<?php
declare(strict_types=1);

function database(): PDO
{
    $configuredDataDirectory = getenv('KELASI_DATA_DIR');
    $dataDirectory = is_string($configuredDataDirectory) && trim($configuredDataDirectory) !== ''
        ? rtrim($configuredDataDirectory, DIRECTORY_SEPARATOR)
        : __DIR__ . DIRECTORY_SEPARATOR . 'data';
    if (!is_dir($dataDirectory) && !mkdir($dataDirectory, 0700, true) && !is_dir($dataDirectory)) {
        throw new RuntimeException('Unable to create the database directory.');
    }

    $pdo = new PDO('sqlite:' . $dataDirectory . DIRECTORY_SEPARATOR . 'kelasi.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA busy_timeout = 5000');

    $version = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
    if ($version > 2) {
        throw new RuntimeException('The SQLite database schema is newer than this application.');
    }
    if ($version === 0) {
        $existingTables = (int) $pdo->query(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        )->fetchColumn();
        if ($existingTables > 0) {
            throw new RuntimeException(
                'An older database format was found. Back it up, then remove the old demo database to initialize the new schema.'
            );
        }
    }

    if ($version === 0) {
        $schema = file_get_contents(__DIR__ . DIRECTORY_SEPARATOR . 'schema.sql');
        if ($schema === false) {
            throw new RuntimeException('Unable to read the SQLite schema.');
        }
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $pdo->exec($schema);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    } elseif ($version === 1) {
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $pdo->exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1))');
            $pdo->exec('ALTER TABLE staff ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL');
            $pdo->exec('CREATE UNIQUE INDEX staff_user_idx ON staff (user_id) WHERE user_id IS NOT NULL');
            $pdo->exec('ALTER TABLE documents ADD COLUMN class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL');
            $pdo->exec("UPDATE users SET role = 'DIRECTOR' WHERE role = 'Administrateur'");
            $pdo->exec(
                "CREATE TABLE class_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
                    class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
                    submitted_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
                    week_start TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    incidents TEXT NOT NULL DEFAULT '',
                    actions_taken TEXT NOT NULL DEFAULT '',
                    needs TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'REVIEWED')),
                    director_comment TEXT NOT NULL DEFAULT '',
                    reviewed_by INTEGER REFERENCES users(id) ON DELETE RESTRICT,
                    reviewed_at TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE (class_id, week_start)
                )"
            );
            $pdo->exec('CREATE INDEX class_reports_school_week_idx ON class_reports (school_id, week_start DESC, status)');
            $pdo->exec('PRAGMA user_version = 2');
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }
    if ((int) $pdo->query('PRAGMA user_version')->fetchColumn() !== 2) {
        throw new RuntimeException('The SQLite schema did not initialize correctly.');
    }

    return $pdo;
}
