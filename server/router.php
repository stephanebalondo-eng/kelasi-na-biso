<?php
declare(strict_types=1);

require_once __DIR__ . DIRECTORY_SEPARATOR . 'Database.php';

const SESSION_COOKIE = 'kelasi_session';
const SESSION_LIFETIME = 1209600;

function respond(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function requireTrustedRequest(): void
{
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if (getenv('APP_ENV') === 'production') {
        $allowedHost = strtolower(trim((string) getenv('KELASI_ALLOWED_HOST')));
        $allowedOrigin = rtrim(trim((string) getenv('KELASI_ALLOWED_ORIGIN')), '/');
        $originParts = parse_url($allowedOrigin);
        if (
            $allowedHost === '' ||
            !is_array($originParts) ||
            ($originParts['scheme'] ?? '') !== 'https' ||
            empty($originParts['host']) ||
            isset($originParts['user']) ||
            isset($originParts['pass']) ||
            isset($originParts['path']) ||
            isset($originParts['query']) ||
            isset($originParts['fragment'])
        ) {
            respond(500, ['error' => 'La configuration de sécurité du serveur est incomplète.']);
        }

        if ($host !== $allowedHost) {
            respond(403, ['error' => 'Hôte de requête non autorisé.']);
        }

        if ($method !== 'GET' && !hash_equals($allowedOrigin, rtrim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), '/'))) {
            respond(403, ['error' => 'Origine de requête non autorisée.']);
        }
        return;
    }

    if (!in_array($host, ['127.0.0.1:8080', 'localhost:8080'], true)) {
        respond(403, ['error' => 'Accès local uniquement.']);
    }

    if ($method !== 'GET') {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        $originHost = strtolower((string) parse_url($origin, PHP_URL_HOST));
        $originPort = (int) (parse_url($origin, PHP_URL_PORT) ?? 80);
        if (
            !in_array($originHost, ['127.0.0.1', 'localhost'], true) ||
            $originPort !== 8080 ||
            explode(':', $host)[0] !== $originHost
        ) {
            respond(403, ['error' => 'Origine de requête non autorisée.']);
        }
    }
}

function readInput(): array
{
    try {
        $input = json_decode(file_get_contents('php://input') ?: '', true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        respond(400, ['error' => 'Corps JSON invalide.']);
    }
    if (!is_array($input)) {
        respond(400, ['error' => 'Corps JSON invalide.']);
    }
    return $input;
}

function requiredText(array $input, string $field, int $maxLength, bool $allowEmpty = false): string
{
    $value = $input[$field] ?? null;
    if (!is_string($value)) {
        throw new InvalidArgumentException('Le champ « ' . $field . ' » est obligatoire.');
    }
    $value = trim($value);
    if ((!$allowEmpty && $value === '') || mb_strlen($value) > $maxLength) {
        throw new InvalidArgumentException('Le champ « ' . $field . ' » est invalide.');
    }
    return $value;
}

function requiredInteger(array $input, string $field, int $minimum, int $maximum): int
{
    $value = filter_var($input[$field] ?? null, FILTER_VALIDATE_INT);
    if ($value === false || $value < $minimum || $value > $maximum) {
        throw new InvalidArgumentException('Le champ « ' . $field . ' » est invalide.');
    }
    return $value;
}

function validDate(string $value, string $field): string
{
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value) {
        throw new InvalidArgumentException('La date « ' . $field . ' » est invalide.');
    }
    return $value;
}

function audit(PDO $pdo, array $user, string $action, string $resource, ?int $resourceId): void
{
    $statement = $pdo->prepare(
        'INSERT INTO audit_logs (school_id, user_id, action, resource_type, resource_id)
         VALUES (:school_id, :user_id, :action, :resource_type, :resource_id)'
    );
    $statement->execute([
        'school_id' => $user['school_id'],
        'user_id' => $user['id'],
        'action' => $action,
        'resource_type' => $resource,
        'resource_id' => $resourceId,
    ]);
}

function sessionCookieOptions(int $expiresAt): array
{
    return [
        'expires' => $expiresAt,
        'path' => '/',
        'httponly' => true,
        'secure' => getenv('APP_ENV') === 'production',
        'samesite' => 'Strict',
    ];
}

function newSession(PDO $pdo, int $userId, int $lifetime = SESSION_LIFETIME): void
{
    $token = bin2hex(random_bytes(32));
    $expiresAt = gmdate('Y-m-d H:i:s', time() + $lifetime);
    $statement = $pdo->prepare('INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)');
    $statement->execute([$userId, hash('sha256', $token), $expiresAt]);
    setcookie(SESSION_COOKIE, $token, sessionCookieOptions(time() + $lifetime));
}

function currentUser(PDO $pdo): ?array
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (!is_string($token) || strlen($token) !== 64) {
        return null;
    }
    $statement = $pdo->prepare(
        'SELECT users.id FROM auth_sessions
         INNER JOIN users ON users.id = auth_sessions.user_id
         WHERE auth_sessions.token_hash = :token_hash
           AND auth_sessions.expires_at > :now
           AND users.status = \'ACTIVE\''
    );
    $statement->execute([
        'token_hash' => hash('sha256', $token),
        'now' => gmdate('Y-m-d H:i:s'),
    ]);
    $userId = $statement->fetchColumn();
    return $userId === false ? null : userProfile($pdo, (int) $userId);
}

function userProfile(PDO $pdo, int $userId): ?array
{
    $statement = $pdo->prepare(
        'SELECT users.id, users.school_id, users.email, users.first_name, users.last_name, users.role,
                users.must_change_password, staff.id AS staff_id,
                schools.name AS school_name, schools.academic_year, schools.currency, schools.timezone,
                organizations.name AS organization_name
         FROM users
         INNER JOIN schools ON schools.id = users.school_id
         INNER JOIN organizations ON organizations.id = schools.organization_id
         LEFT JOIN staff ON staff.user_id = users.id
         WHERE users.id = ? AND users.status = \'ACTIVE\''
    );
    $statement->execute([$userId]);
    $user = $statement->fetch();
    return $user === false ? null : $user;
}

function requireUser(?array $user): array
{
    if ($user === null) {
        respond(401, ['error' => 'Votre session a expiré. Veuillez vous reconnecter.']);
    }
    return $user;
}

function isDirector(array $user): bool
{
    return $user['role'] === 'DIRECTOR';
}

function requireDirector(array $user): void
{
    if (!isDirector($user)) {
        respond(403, ['error' => 'Cette opération est réservée au directeur.']);
    }
}

function requireClassAccess(PDO $pdo, array $user, int $classId): void
{
    $query = $pdo->prepare(
        'SELECT COUNT(*) FROM classes
         WHERE classes.id = :class_id AND classes.school_id = :school_id
           AND (
             CAST(:is_director AS INTEGER) = 1 OR EXISTS (
               SELECT 1 FROM staff
               WHERE staff.id = classes.titular_id AND staff.user_id = :user_id
             ) AND classes.status = \'ACTIVE\'
           )'
    );
    $query->execute([
        'class_id' => $classId,
        'school_id' => $user['school_id'],
        'is_director' => isDirector($user) ? 1 : 0,
        'user_id' => $user['id'],
    ]);
    if ((int) $query->fetchColumn() !== 1) {
        respond(403, ['error' => 'Vous n’êtes pas titulaire de cette classe.']);
    }
}

function requireStudentAccess(PDO $pdo, array $user, int $studentId): void
{
    $query = $pdo->prepare(
        'SELECT students.class_id FROM students
         WHERE students.id = ? AND students.school_id = ?'
    );
    $query->execute([$studentId, $user['school_id']]);
    $classId = $query->fetchColumn();
    if ($classId === false) {
        respond(404, ['error' => 'Élève introuvable.']);
    }
    if (!isDirector($user)) {
        if ($classId === null) {
            respond(403, ['error' => 'Cet élève n’est affecté à aucune de vos classes.']);
        }
        requireClassAccess($pdo, $user, (int) $classId);
    }
}

function temporaryPassword(): string
{
    $characters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
    $password = [
        $characters[random_int(0, 25)],
        $characters[random_int(26, 51)],
        $characters[random_int(52, 61)],
        $characters[random_int(62, strlen($characters) - 1)],
    ];
    for ($index = 0; $index < 12; $index++) {
        $password[] = $characters[random_int(0, strlen($characters) - 1)];
    }
    for ($index = count($password) - 1; $index > 0; $index--) {
        $swap = random_int(0, $index);
        [$password[$index], $password[$swap]] = [$password[$swap], $password[$index]];
    }
    return implode('', $password);
}

function studentList(PDO $pdo, array $user): array
{
    $statement = $pdo->prepare(
        'SELECT students.id, students.student_code, students.first_name, students.last_name,
                students.gender, students.date_of_birth, students.guardian_name, students.guardian_phone,
                students.status, students.enrolled_at, students.class_id, classes.name AS class_name
         FROM students
         LEFT JOIN classes ON classes.id = students.class_id
         WHERE students.school_id = :school_id
           AND (
             CAST(:is_director AS INTEGER) = 1 OR EXISTS (
               SELECT 1 FROM staff
                 WHERE staff.id = classes.titular_id AND staff.user_id = :user_id
             )
               AND classes.status = \'ACTIVE\'
           )
         ORDER BY students.enrolled_at DESC, students.id DESC'
    );
    $statement->execute([
        'school_id' => $user['school_id'],
        'is_director' => isDirector($user) ? 1 : 0,
        'user_id' => $user['id'],
    ]);
    return $statement->fetchAll();
}

function dashboardData(PDO $pdo, array $user): array
{
    $schoolId = $user['school_id'];
    $month = date('Y-m');
    $today = date('Y-m-d');

    if (!isDirector($user)) {
        $classes = $pdo->prepare(
            'SELECT classes.id, classes.name, classes.level
             FROM classes INNER JOIN staff ON staff.id = classes.titular_id
             WHERE classes.school_id = ? AND staff.user_id = ? AND classes.status = \'ACTIVE\'
             ORDER BY classes.name'
        );
        $classes->execute([$schoolId, $user['id']]);
        $assignedClasses = $classes->fetchAll();
        $classIds = array_map(static fn(array $class): int => (int) $class['id'], $assignedClasses);
        $classCount = count($classIds);
        $studentCount = 0;
        $attendanceCounts = ['PRESENT' => 0, 'LATE' => 0, 'ABSENT' => 0, 'EXCUSED' => 0];
        $recentStudents = [];
        $monthly = [];
        if ($classCount > 0) {
            $placeholders = implode(',', array_fill(0, $classCount, '?'));
            $count = $pdo->prepare(
                "SELECT COUNT(*) FROM students WHERE school_id = ? AND class_id IN ($placeholders) AND status != 'ARCHIVED'"
            );
            $count->execute(array_merge([$schoolId], $classIds));
            $studentCount = (int) $count->fetchColumn();
            $attendance = $pdo->prepare(
                "SELECT attendance.status, COUNT(*) AS total FROM attendance
                 INNER JOIN students ON students.id = attendance.student_id
                 WHERE attendance.school_id = ? AND students.class_id IN ($placeholders)
                   AND attendance.attendance_date = ? GROUP BY attendance.status"
            );
            $attendance->execute(array_merge([$schoolId], $classIds, [$today]));
            foreach ($attendance->fetchAll() as $row) {
                $attendanceCounts[$row['status']] = (int) $row['total'];
            }
            $recent = $pdo->prepare(
                "SELECT students.id, students.student_code, students.first_name, students.last_name,
                        students.status, students.enrolled_at, classes.name AS class_name
                 FROM students INNER JOIN classes ON classes.id = students.class_id
                 WHERE students.school_id = ? AND students.class_id IN ($placeholders)
                 ORDER BY students.enrolled_at DESC, students.id DESC LIMIT 5"
            );
            $recent->execute(array_merge([$schoolId], $classIds));
            $recentStudents = $recent->fetchAll();
            $enrollments = $pdo->prepare(
                "SELECT strftime('%Y-%m', enrolled_at) AS month, COUNT(*) AS total
                 FROM students WHERE school_id = ? AND class_id IN ($placeholders)
                   AND enrolled_at >= date('now', '-11 months', 'start of month')
                 GROUP BY month ORDER BY month"
            );
            $enrollments->execute(array_merge([$schoolId], $classIds));
            $monthly = $enrollments->fetchAll();
        }
        $reports = $pdo->prepare(
            'SELECT COUNT(*) FROM class_reports
             INNER JOIN classes ON classes.id = class_reports.class_id
             INNER JOIN staff ON staff.id = classes.titular_id
             WHERE class_reports.school_id = ? AND staff.user_id = ? AND class_reports.week_start = ?'
        );
        $reports->execute([$schoolId, $user['id'], date('Y-m-d', strtotime('monday this week'))]);
        return [
            'counts' => [
                'students' => $studentCount,
                'staff' => 0,
                'classes' => $classCount,
                'monthly_revenue_minor' => 0,
                'currency' => $user['currency'],
            ],
            'attendance' => $attendanceCounts,
            'recent_students' => $recentStudents,
            'enrollments_by_month' => $monthly,
            'activities' => [],
            'assigned_classes' => $assignedClasses,
            'weekly_report_submitted' => $classCount > 0 && (int) $reports->fetchColumn() === $classCount,
        ];
    }

    $count = $pdo->prepare('SELECT COUNT(*) FROM students WHERE school_id = ? AND status != \'ARCHIVED\'');
    $count->execute([$schoolId]);
    $studentCount = (int) $count->fetchColumn();
    $count = $pdo->prepare('SELECT COUNT(*) FROM staff WHERE school_id = ? AND status = \'ACTIVE\'');
    $count->execute([$schoolId]);
    $staffCount = (int) $count->fetchColumn();
    $count = $pdo->prepare('SELECT COUNT(*) FROM classes WHERE school_id = ? AND status = \'ACTIVE\'');
    $count->execute([$schoolId]);
    $classCount = (int) $count->fetchColumn();
    $revenue = $pdo->prepare(
        'SELECT COALESCE(SUM(amount_minor), 0) FROM payments
         WHERE school_id = :school_id AND substr(paid_at, 1, 7) = :month AND currency = :currency
           AND NOT EXISTS (SELECT 1 FROM payment_reversals WHERE payment_id = payments.id)'
    );
    $revenue->execute(['school_id' => $schoolId, 'month' => $month, 'currency' => $user['currency']]);
    $attendance = $pdo->prepare(
        'SELECT status, COUNT(*) AS total FROM attendance
         WHERE school_id = :school_id AND attendance_date = :today GROUP BY status'
    );
    $attendance->execute(['school_id' => $schoolId, 'today' => $today]);
    $attendanceCounts = ['PRESENT' => 0, 'LATE' => 0, 'ABSENT' => 0, 'EXCUSED' => 0];
    foreach ($attendance->fetchAll() as $row) {
        $attendanceCounts[$row['status']] = (int) $row['total'];
    }
    $recent = $pdo->prepare(
        'SELECT id, student_code, first_name, last_name, status, enrolled_at, class_name
         FROM (
             SELECT students.id, students.student_code, students.first_name, students.last_name,
                    students.status, students.enrolled_at, classes.name AS class_name
             FROM students LEFT JOIN classes ON classes.id = students.class_id
             WHERE students.school_id = :school_id
         )
         ORDER BY enrolled_at DESC, id DESC LIMIT 5'
    );
    $recent->execute(['school_id' => $schoolId]);
    $monthly = $pdo->prepare(
        'SELECT strftime(\'%Y-%m\', enrolled_at) AS month, COUNT(*) AS total
         FROM students
         WHERE school_id = :school_id AND enrolled_at >= date(\'now\', \'-11 months\', \'start of month\')
         GROUP BY month ORDER BY month'
    );
    $monthly->execute(['school_id' => $schoolId]);
    $activities = $pdo->prepare(
        'SELECT action, resource_type, created_at FROM audit_logs
         WHERE school_id = :school_id ORDER BY id DESC LIMIT 5'
    );
    $activities->execute(['school_id' => $schoolId]);

    return [
        'counts' => [
            'students' => $studentCount,
            'staff' => $staffCount,
            'classes' => $classCount,
            'monthly_revenue_minor' => (int) $revenue->fetchColumn(),
            'currency' => $user['currency'],
        ],
        'attendance' => $attendanceCounts,
        'recent_students' => $recent->fetchAll(),
        'enrollments_by_month' => $monthly->fetchAll(),
        'activities' => $activities->fetchAll(),
    ];
}

function comprehensiveReportData(PDO $pdo, array $user): array
{
    $schoolId = (int) $user['school_id'];
    if (!isDirector($user)) {
        $classes = $pdo->prepare(
            'SELECT id FROM classes
             WHERE school_id = ? AND status = \'ACTIVE\' AND titular_id = (
               SELECT id FROM staff WHERE user_id = ?
             )'
        );
        $classes->execute([$schoolId, $user['id']]);
        $classIds = array_map('intval', $classes->fetchAll(PDO::FETCH_COLUMN));
        if ($classIds === []) {
            return [
                'enrollments_by_month' => [],
                'attendance_history' => ['totals' => [], 'total_records' => 0, 'by_month' => []],
                'attendance_records' => [],
                'grade_summary' => ['total' => 0, 'average_percent' => 0],
                'grades_by_subject' => [],
                'payments_by_currency' => [],
                'payments_by_month' => [],
            ];
        }
        $placeholders = implode(',', array_fill(0, count($classIds), '?'));
        $enrollments = $pdo->prepare(
            "SELECT strftime('%Y-%m', enrolled_at) AS month, COUNT(*) AS total
             FROM students WHERE school_id = ? AND class_id IN ($placeholders)
             GROUP BY month ORDER BY month"
        );
        $enrollments->execute(array_merge([$schoolId], $classIds));
        $attendanceTotals = ['PRESENT' => 0, 'LATE' => 0, 'ABSENT' => 0, 'EXCUSED' => 0];
        $attendance = $pdo->prepare(
            "SELECT attendance.status, COUNT(*) AS total
             FROM attendance INNER JOIN students ON students.id = attendance.student_id
             WHERE attendance.school_id = ? AND students.class_id IN ($placeholders)
             GROUP BY attendance.status"
        );
        $attendance->execute(array_merge([$schoolId], $classIds));
        foreach ($attendance->fetchAll() as $row) {
            $attendanceTotals[$row['status']] = (int) $row['total'];
        }
        $attendanceByMonth = $pdo->prepare(
            "SELECT substr(attendance.attendance_date, 1, 7) AS month, COUNT(*) AS total,
                    SUM(CASE WHEN attendance.status = 'PRESENT' THEN 1 ELSE 0 END) AS present,
                    SUM(CASE WHEN attendance.status = 'LATE' THEN 1 ELSE 0 END) AS late,
                    SUM(CASE WHEN attendance.status = 'ABSENT' THEN 1 ELSE 0 END) AS absent,
                    SUM(CASE WHEN attendance.status = 'EXCUSED' THEN 1 ELSE 0 END) AS excused
             FROM attendance INNER JOIN students ON students.id = attendance.student_id
             WHERE attendance.school_id = ? AND students.class_id IN ($placeholders)
             GROUP BY month ORDER BY month"
        );
        $attendanceByMonth->execute(array_merge([$schoolId], $classIds));
        $attendanceRecords = $pdo->prepare(
            "SELECT attendance.attendance_date, students.student_code, students.first_name,
                    students.last_name, classes.name AS class_name, attendance.status, attendance.note
             FROM attendance INNER JOIN students ON students.id = attendance.student_id
             INNER JOIN classes ON classes.id = students.class_id
             WHERE attendance.school_id = ? AND students.class_id IN ($placeholders)
             ORDER BY attendance.attendance_date DESC, students.last_name, students.first_name"
        );
        $attendanceRecords->execute(array_merge([$schoolId], $classIds));
        $gradeSummary = $pdo->prepare(
            "SELECT COUNT(*) AS total,
                    COALESCE(ROUND(SUM(grades.score_hundredths) * 100.0 /
                      NULLIF(SUM(grades.maximum_hundredths), 0), 1), 0) AS average_percent
             FROM grades INNER JOIN students ON students.id = grades.student_id
             WHERE grades.school_id = ? AND students.class_id IN ($placeholders)
               AND grades.status = 'ACTIVE'"
        );
        $gradeSummary->execute(array_merge([$schoolId], $classIds));
        $gradesBySubject = $pdo->prepare(
            "SELECT grades.subject, COUNT(*) AS total,
                    COALESCE(ROUND(SUM(grades.score_hundredths) * 100.0 /
                      NULLIF(SUM(grades.maximum_hundredths), 0), 1), 0) AS average_percent
             FROM grades INNER JOIN students ON students.id = grades.student_id
             WHERE grades.school_id = ? AND students.class_id IN ($placeholders)
               AND grades.status = 'ACTIVE'
             GROUP BY grades.subject ORDER BY grades.subject"
        );
        $gradesBySubject->execute(array_merge([$schoolId], $classIds));
        return [
            'enrollments_by_month' => $enrollments->fetchAll(),
            'attendance_history' => [
                'totals' => $attendanceTotals,
                'total_records' => array_sum($attendanceTotals),
                'by_month' => $attendanceByMonth->fetchAll(),
            ],
            'attendance_records' => $attendanceRecords->fetchAll(),
            'grade_summary' => $gradeSummary->fetch(),
            'grades_by_subject' => $gradesBySubject->fetchAll(),
            'payments_by_currency' => [],
            'payments_by_month' => [],
        ];
    }
    $report = dashboardData($pdo, $user);

    $enrollments = $pdo->prepare(
        'SELECT strftime(\'%Y-%m\', enrolled_at) AS month, COUNT(*) AS total
         FROM students WHERE school_id = ?
         GROUP BY month ORDER BY month'
    );
    $enrollments->execute([$schoolId]);

    $attendanceTotals = ['PRESENT' => 0, 'LATE' => 0, 'ABSENT' => 0, 'EXCUSED' => 0];
    $query = $pdo->prepare(
        'SELECT status, COUNT(*) AS total FROM attendance
         WHERE school_id = ? GROUP BY status'
    );
    $query->execute([$schoolId]);
    foreach ($query->fetchAll() as $row) {
        $attendanceTotals[$row['status']] = (int) $row['total'];
    }
    $attendanceByMonth = $pdo->prepare(
        'SELECT substr(attendance_date, 1, 7) AS month, COUNT(*) AS total,
                SUM(CASE WHEN status = \'PRESENT\' THEN 1 ELSE 0 END) AS present,
                SUM(CASE WHEN status = \'LATE\' THEN 1 ELSE 0 END) AS late,
                SUM(CASE WHEN status = \'ABSENT\' THEN 1 ELSE 0 END) AS absent,
                SUM(CASE WHEN status = \'EXCUSED\' THEN 1 ELSE 0 END) AS excused
         FROM attendance WHERE school_id = ?
         GROUP BY month ORDER BY month'
    );
    $attendanceByMonth->execute([$schoolId]);
    $attendanceRecords = $pdo->prepare(
        'SELECT attendance.attendance_date, students.student_code, students.first_name, students.last_name,
                classes.name AS class_name, attendance.status, attendance.note
         FROM attendance
         INNER JOIN students ON students.id = attendance.student_id
         LEFT JOIN classes ON classes.id = students.class_id AND classes.school_id = attendance.school_id
         WHERE attendance.school_id = ?
         ORDER BY attendance.attendance_date DESC, classes.name, students.last_name, students.first_name'
    );
    $attendanceRecords->execute([$schoolId]);

    $gradeSummary = $pdo->prepare(
        'SELECT COUNT(*) AS total,
                COALESCE(SUM(score_hundredths), 0) AS score_total,
                COALESCE(SUM(maximum_hundredths), 0) AS maximum_total,
                COALESCE(ROUND(SUM(score_hundredths) * 100.0 / NULLIF(SUM(maximum_hundredths), 0), 1), 0) AS average_percent
         FROM grades WHERE school_id = ? AND status = \'ACTIVE\''
    );
    $gradeSummary->execute([$schoolId]);
    $gradeBySubject = $pdo->prepare(
        'SELECT subject, COUNT(*) AS total,
                COALESCE(SUM(score_hundredths), 0) AS score_total,
                COALESCE(SUM(maximum_hundredths), 0) AS maximum_total,
                COALESCE(ROUND(SUM(score_hundredths) * 100.0 / NULLIF(SUM(maximum_hundredths), 0), 1), 0) AS average_percent
         FROM grades WHERE school_id = ? AND status = \'ACTIVE\'
         GROUP BY subject ORDER BY subject'
    );
    $gradeBySubject->execute([$schoolId]);

    $paymentTotals = $pdo->prepare(
        'SELECT payments.currency, COUNT(*) AS total,
                SUM(CASE WHEN payment_reversals.id IS NULL THEN 1 ELSE 0 END) AS confirmed_count,
                SUM(CASE WHEN payment_reversals.id IS NOT NULL THEN 1 ELSE 0 END) AS reversed_count,
                COALESCE(SUM(CASE WHEN payment_reversals.id IS NULL THEN payments.amount_minor ELSE 0 END), 0) AS confirmed_minor,
                COALESCE(SUM(CASE WHEN payment_reversals.id IS NOT NULL THEN payments.amount_minor ELSE 0 END), 0) AS reversed_minor
         FROM payments LEFT JOIN payment_reversals ON payment_reversals.payment_id = payments.id
         WHERE payments.school_id = ? GROUP BY payments.currency ORDER BY payments.currency'
    );
    $paymentTotals->execute([$schoolId]);
    $paymentsByMonth = $pdo->prepare(
        'SELECT substr(payments.paid_at, 1, 7) AS month, payments.currency,
                COUNT(*) AS total,
                SUM(CASE WHEN payment_reversals.id IS NULL THEN 1 ELSE 0 END) AS confirmed_count,
                COALESCE(SUM(CASE WHEN payment_reversals.id IS NULL THEN payments.amount_minor ELSE 0 END), 0) AS confirmed_minor
         FROM payments LEFT JOIN payment_reversals ON payment_reversals.payment_id = payments.id
         WHERE payments.school_id = ?
         GROUP BY month, payments.currency ORDER BY month, payments.currency'
    );
    $paymentsByMonth->execute([$schoolId]);

    $report['enrollments_by_month'] = $enrollments->fetchAll();
    $report['attendance_history'] = [
        'totals' => $attendanceTotals,
        'total_records' => array_sum($attendanceTotals),
        'by_month' => $attendanceByMonth->fetchAll(),
    ];
    $report['attendance_records'] = $attendanceRecords->fetchAll();
    $report['grade_summary'] = $gradeSummary->fetch();
    $report['grades_by_subject'] = $gradeBySubject->fetchAll();
    $report['payments_by_currency'] = $paymentTotals->fetchAll();
    $report['payments_by_month'] = $paymentsByMonth->fetchAll();
    return $report;
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if (!is_string($path)) {
    $path = '/';
}

// Serve React App or static assets if in apps/web/dist
$webRoot = __DIR__ . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'apps' . DIRECTORY_SEPARATOR . 'web';
$distRoot = $webRoot . DIRECTORY_SEPARATOR . 'dist';
$isApi = str_starts_with($path, '/api/');

if (!$isApi) {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET' || $method === 'HEAD') {
        $cleanPath = '/' . ltrim($path, '/');
        if ($cleanPath === '/') {
            $cleanPath = '/index.html';
        }

        // If file exists in dist (assets, fonts, images, etc.)
        $filePath = realpath($distRoot . DIRECTORY_SEPARATOR . ltrim($cleanPath, '/'));
        if ($filePath !== false && str_starts_with($filePath, realpath($distRoot)) && is_file($filePath)) {
            $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
            $mimeTypes = [
                'html' => 'text/html; charset=utf-8',
                'js' => 'application/javascript; charset=utf-8',
                'css' => 'text/css; charset=utf-8',
                'json' => 'application/json; charset=utf-8',
                'webmanifest' => 'application/manifest+json',
                'png' => 'image/png',
                'jpg' => 'image/jpeg',
                'jpeg' => 'image/jpeg',
                'gif' => 'image/gif',
                'svg' => 'image/svg+xml',
                'ico' => 'image/x-icon',
                'woff' => 'font/woff',
                'woff2' => 'font/woff2',
                'ttf' => 'font/ttf',
                'map' => 'application/json',
            ];
            $mime = $mimeTypes[$ext] ?? 'application/octet-stream';
            header('Content-Type: ' . $mime);
            header('Content-Length: ' . filesize($filePath));
            $cacheControl = in_array($cleanPath, ['/sw.js', '/manifest.webmanifest'], true) || $ext === 'html'
                ? 'no-cache'
                : 'public, max-age=31536000, immutable';
            header('Cache-Control: ' . $cacheControl);
            readfile($filePath);
            exit;
        }

        // If file exists directly in web root (fallback)
        $rootFilePath = realpath($webRoot . DIRECTORY_SEPARATOR . ltrim($cleanPath, '/'));
        if ($rootFilePath !== false && str_starts_with($rootFilePath, realpath($webRoot)) && is_file($rootFilePath)) {
            $ext = strtolower(pathinfo($rootFilePath, PATHINFO_EXTENSION));
            $mimeTypes = [
                'html' => 'text/html; charset=utf-8',
                'js' => 'application/javascript; charset=utf-8',
                'css' => 'text/css; charset=utf-8',
                'json' => 'application/json; charset=utf-8',
                'webmanifest' => 'application/manifest+json',
                'png' => 'image/png',
                'jpg' => 'image/jpeg',
                'jpeg' => 'image/jpeg',
                'gif' => 'image/gif',
                'svg' => 'image/svg+xml',
                'ico' => 'image/x-icon',
                'woff' => 'font/woff',
                'woff2' => 'font/woff2',
                'ttf' => 'font/ttf',
                'map' => 'application/json',
            ];
            $mime = $mimeTypes[$ext] ?? 'application/octet-stream';
            header('Content-Type: ' . $mime);
            header('Content-Length: ' . filesize($rootFilePath));
            readfile($rootFilePath);
            exit;
        }

        // SPA Fallback: serve index.html for all other non-API routes
        $indexFile = $distRoot . DIRECTORY_SEPARATOR . 'index.html';
        if (file_exists($indexFile)) {
            header('Content-Type: text/html; charset=utf-8');
            readfile($indexFile);
            exit;
        }

        $rootIndex = $webRoot . DIRECTORY_SEPARATOR . 'index.html';
        if (file_exists($rootIndex)) {
            header('Content-Type: text/html; charset=utf-8');
            readfile($rootIndex);
            exit;
        }
    }
    return false;
}

header('X-Content-Type-Options: nosniff');
requireTrustedRequest();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = database();

    if ($path === '/api/health' && $method === 'GET') {
        respond(200, ['status' => 'ok', 'database' => 'sqlite']);
    }
    if ($path === '/api/auth/status' && $method === 'GET') {
        $users = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        respond(200, ['setup_required' => $users === 0]);
    }
    if ($path === '/api/setup' && $method === 'POST') {
        if ((int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() !== 0) {
            respond(409, ['error' => 'La configuration initiale a déjà été effectuée.']);
        }
        $input = readInput();
        $organization = requiredText($input, 'organization_name', 160);
        $school = requiredText($input, 'school_name', 160);
        $firstName = requiredText($input, 'first_name', 80);
        $lastName = requiredText($input, 'last_name', 80);
        $email = mb_strtolower(requiredText($input, 'email', 254));
        $password = $input['password'] ?? null;
        $currency = $input['currency'] ?? 'USD';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException('Adresse e-mail invalide.');
        }
        if (
            !is_string($password) || strlen($password) < 12 || strlen($password) > 200 ||
            preg_match('/[a-z]/', $password) !== 1 ||
            preg_match('/[A-Z]/', $password) !== 1 ||
            preg_match('/\d/', $password) !== 1 ||
            preg_match('/[^A-Za-z0-9]/', $password) !== 1
        ) {
            throw new InvalidArgumentException(
                'Le mot de passe doit contenir 12 caractères minimum, une minuscule, une majuscule, un chiffre et un symbole.'
            );
        }
        if (!in_array($currency, ['USD', 'CDF'], true)) {
            throw new InvalidArgumentException('La devise sélectionnée est invalide.');
        }
        $academicYear = requiredText($input, 'academic_year', 20);
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            if ((int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() !== 0) {
                $pdo->rollBack();
                respond(409, ['error' => 'La configuration initiale a déjà été effectuée.']);
            }
            $insert = $pdo->prepare('INSERT INTO organizations (name) VALUES (?)');
            $insert->execute([$organization]);
            $organizationId = (int) $pdo->lastInsertId();
            $insert = $pdo->prepare(
                'INSERT INTO schools (organization_id, name, academic_year, currency) VALUES (?, ?, ?, ?)'
            );
            $insert->execute([$organizationId, $school, $academicYear, $currency]);
            $schoolId = (int) $pdo->lastInsertId();
            $insert = $pdo->prepare(
                'INSERT INTO users (school_id, email, first_name, last_name, password_hash, role)
                 VALUES (?, ?, ?, ?, ?, \'DIRECTOR\')'
            );
            $insert->execute([$schoolId, $email, $firstName, $lastName, password_hash($password, PASSWORD_DEFAULT)]);
            $userId = (int) $pdo->lastInsertId();
            audit($pdo, ['school_id' => $schoolId, 'id' => $userId], 'Configuration initiale créée', 'setup', null);
            $pdo->commit();
            newSession($pdo, $userId);
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        respond(201, ['user' => userProfile($pdo, $userId)]);
    }
    if ($path === '/api/login' && $method === 'POST') {
        $input = readInput();
        $email = mb_strtolower(requiredText($input, 'email', 254));
        $password = $input['password'] ?? null;
        $remember = ($input['remember'] ?? false) === true;
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !is_string($password) || strlen($password) > 200) {
            respond(401, ['error' => 'Adresse e-mail ou mot de passe incorrect.']);
        }
        $query = $pdo->prepare(
            'SELECT id, password_hash, status, failed_login_count, locked_until
             FROM users WHERE email = :email'
        );
        $query->execute(['email' => $email]);
        $account = $query->fetch();
        $now = gmdate('Y-m-d H:i:s');
        if ($account === false || $account['status'] !== 'ACTIVE') {
            respond(401, ['error' => 'Adresse e-mail ou mot de passe incorrect.']);
        }
        if ($account['locked_until'] !== null && $account['locked_until'] > $now) {
            $retryAfter = max(1, strtotime($account['locked_until'] . ' UTC') - time());
            header('Retry-After: ' . $retryAfter);
            respond(429, ['error' => 'Trop de tentatives. Réessayez dans ' . ceil($retryAfter / 60) . ' minute(s).']);
        }
        if (!password_verify($password, $account['password_hash'])) {
            $failures = (int) $account['failed_login_count'] + 1;
            $isLocked = $failures >= 5;
            $lock = $isLocked ? gmdate('Y-m-d H:i:s', time() + 900) : null;
            $update = $pdo->prepare(
                'UPDATE users SET failed_login_count = :failures, locked_until = :locked_until WHERE id = :id'
            );
            $update->execute(['failures' => $failures, 'locked_until' => $lock, 'id' => $account['id']]);
            if ($isLocked) {
                header('Retry-After: 900');
                respond(429, ['error' => 'Trop de tentatives. Réessayez dans 15 minutes.']);
            }
            respond(401, ['error' => 'Adresse e-mail ou mot de passe incorrect.']);
        }
        $update = $pdo->prepare(
            'UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP WHERE id = ?'
        );
        $update->execute([$account['id']]);
        newSession($pdo, (int) $account['id'], $remember ? SESSION_LIFETIME : 86400);
        respond(200, ['user' => userProfile($pdo, (int) $account['id'])]);
    }
    if ($path === '/api/logout' && $method === 'POST') {
        $token = $_COOKIE[SESSION_COOKIE] ?? '';
        if (is_string($token) && strlen($token) === 64) {
            $delete = $pdo->prepare('DELETE FROM auth_sessions WHERE token_hash = ?');
            $delete->execute([hash('sha256', $token)]);
        }
        setcookie(SESSION_COOKIE, '', sessionCookieOptions(1));
        respond(200, ['ok' => true]);
    }

    $user = requireUser(currentUser($pdo));
    date_default_timezone_set((string) $user['timezone']);
    $schoolId = (int) $user['school_id'];

    if (
        (int) $user['must_change_password'] === 1 &&
        !($path === '/api/account/password' && $method === 'POST') &&
        !($path === '/api/me' && $method === 'GET')
    ) {
        respond(428, ['error' => 'Changez votre mot de passe provisoire avant de continuer.']);
    }
    if ($path === '/api/account/password' && $method === 'POST') {
        $input = readInput();
        $currentPassword = $input['current_password'] ?? null;
        $newPassword = $input['new_password'] ?? null;
        $passwordQuery = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
        $passwordQuery->execute([$user['id']]);
        $passwordHash = $passwordQuery->fetchColumn();
        if (
            !is_string($currentPassword) || !is_string($passwordHash) || !password_verify($currentPassword, $passwordHash) ||
            !is_string($newPassword) || strlen($newPassword) < 12 || strlen($newPassword) > 200 ||
            preg_match('/[a-z]/', $newPassword) !== 1 ||
            preg_match('/[A-Z]/', $newPassword) !== 1 ||
            preg_match('/\d/', $newPassword) !== 1 ||
            preg_match('/[^A-Za-z0-9]/', $newPassword) !== 1
        ) {
            throw new InvalidArgumentException(
                'Le mot de passe actuel est incorrect ou le nouveau mot de passe ne respecte pas les critères de sécurité.'
            );
        }
        $update = $pdo->prepare(
            'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?'
        );
        $update->execute([password_hash($newPassword, PASSWORD_DEFAULT), $user['id']]);
        audit($pdo, $user, 'Mot de passe provisoire remplacé', 'account', (int) $user['id']);
        respond(200, ['user' => userProfile($pdo, (int) $user['id'])]);
    }
    if ($path === '/api/me' && $method === 'GET') {
        respond(200, ['user' => $user]);
    }
    if ($path === '/api/dashboard' && $method === 'GET') {
        respond(200, dashboardData($pdo, $user));
    }
    if ($path === '/api/students' && $method === 'GET') {
        respond(200, studentList($pdo, $user));
    }
    if ($path === '/api/students' && $method === 'POST') {
        $input = readInput();
        $firstName = requiredText($input, 'first_name', 80);
        $lastName = requiredText($input, 'last_name', 80);
        $guardianName = requiredText($input, 'guardian_name', 160, true);
        $guardianPhone = requiredText($input, 'guardian_phone', 40, true);
        $gender = requiredText($input, 'gender', 24, true);
        $classId = isset($input['class_id']) && $input['class_id'] !== ''
            ? requiredInteger($input, 'class_id', 1, PHP_INT_MAX)
            : null;
        if (!isDirector($user) && $classId === null) {
            throw new InvalidArgumentException('Choisissez une classe qui vous est attribuée.');
        }
        $birthDate = isset($input['date_of_birth']) && $input['date_of_birth'] !== ''
            ? validDate(requiredText($input, 'date_of_birth', 10), 'date_of_birth')
            : null;
        if ($classId !== null) {
            $check = $pdo->prepare(
                'SELECT COUNT(*) FROM classes
                 WHERE id = ? AND school_id = ? AND status = \'ACTIVE\'
                   AND (CAST(? AS INTEGER) = 1 OR EXISTS (
                     SELECT 1 FROM staff
                     WHERE staff.id = classes.titular_id AND staff.user_id = ?
                   ))'
            );
            $check->execute([$classId, $schoolId, isDirector($user) ? 1 : 0, $user['id']]);
            if ((int) $check->fetchColumn() !== 1) {
                respond(403, ['error' => 'Vous ne pouvez pas ajouter d’élève dans cette classe.']);
            }
        }
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        $year = date('Y');
        $code = $pdo->prepare(
            'SELECT COUNT(*) + 1 FROM students WHERE school_id = ? AND substr(student_code, 4, 4) = ?'
        );
        $code->execute([$schoolId, $year]);
        $studentCode = 'EL-' . $year . '-' . str_pad((string) $code->fetchColumn(), 5, '0', STR_PAD_LEFT);
        $insert = $pdo->prepare(
            'INSERT INTO students
             (school_id, class_id, student_code, first_name, last_name, gender, date_of_birth, guardian_name, guardian_phone)
             VALUES (:school_id, :class_id, :student_code, :first_name, :last_name, :gender, :date_of_birth, :guardian_name, :guardian_phone)'
        );
        $insert->execute([
            'school_id' => $schoolId,
            'class_id' => $classId,
            'student_code' => $studentCode,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'gender' => $gender,
            'date_of_birth' => $birthDate,
            'guardian_name' => $guardianName,
            'guardian_phone' => $guardianPhone,
        ]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Élève ajouté', 'student', $id);
        $pdo->commit();
        $statement = $pdo->prepare(
            'SELECT students.*, classes.name AS class_name FROM students
             LEFT JOIN classes ON classes.id = students.class_id WHERE students.id = ? AND students.school_id = ?'
        );
        $statement->execute([$id, $schoolId]);
        respond(201, $statement->fetch());
    }

    if ($path === '/api/classes' && $method === 'GET') {
        $query = $pdo->prepare(
            'SELECT classes.id, classes.name, classes.level, classes.capacity, classes.room, classes.status,
                    classes.titular_id, staff.first_name || \' \' || staff.last_name AS titular_name,
                    staff.user_id AS titular_user_id,
                    COUNT(students.id) AS student_count
             FROM classes LEFT JOIN staff ON staff.id = classes.titular_id
             LEFT JOIN users ON users.id = staff.user_id AND users.status = \'ACTIVE\'
             LEFT JOIN students ON students.class_id = classes.id AND students.status != \'ARCHIVED\'
             WHERE classes.school_id = :school_id
               AND (CAST(:is_director AS INTEGER) = 1 OR (users.id = :user_id AND classes.status = \'ACTIVE\'))
             GROUP BY classes.id ORDER BY classes.name'
        );
        $query->execute([
            'school_id' => $schoolId,
            'is_director' => isDirector($user) ? 1 : 0,
            'user_id' => $user['id'],
        ]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/classes' && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $name = requiredText($input, 'name', 80);
        $level = requiredText($input, 'level', 80);
        $capacity = requiredInteger($input, 'capacity', 1, 500);
        $room = requiredText($input, 'room', 80, true);
        $titularId = isset($input['titular_id']) && $input['titular_id'] !== ''
            ? requiredInteger($input, 'titular_id', 1, PHP_INT_MAX)
            : null;
        if ($titularId === null) {
            throw new InvalidArgumentException('Attribuez un titulaire disposant d’un compte actif à cette classe.');
        }
        $check = $pdo->prepare(
            'SELECT COUNT(*) FROM staff
             INNER JOIN users ON users.id = staff.user_id AND users.status = \'ACTIVE\'
             WHERE staff.id = ? AND staff.school_id = ? AND staff.status = \'ACTIVE\''
        );
        $check->execute([$titularId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            throw new InvalidArgumentException('Le titulaire doit être un membre actif disposant d’un compte.');
        }
        $insert = $pdo->prepare(
            'INSERT INTO classes (school_id, name, level, capacity, room, titular_id) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([$schoolId, $name, $level, $capacity, $room, $titularId]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Classe créée', 'class', $id);
        respond(201, ['id' => $id]);
    }
    if (preg_match('#^/api/classes/([0-9]+)$#', $path, $matches) === 1 && $method === 'PATCH') {
        requireDirector($user);
        $classId = (int) $matches[1];
        $input = readInput();
        $titularId = isset($input['titular_id']) && $input['titular_id'] !== ''
            ? requiredInteger($input, 'titular_id', 1, PHP_INT_MAX)
            : null;
        if ($titularId === null) {
            throw new InvalidArgumentException('Chaque classe doit conserver un titulaire disposant d’un compte actif.');
        }
        $check = $pdo->prepare(
            'SELECT COUNT(*) FROM staff
             INNER JOIN users ON users.id = staff.user_id AND users.status = \'ACTIVE\'
             WHERE staff.id = ? AND staff.school_id = ? AND staff.status = \'ACTIVE\''
        );
        $check->execute([$titularId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            throw new InvalidArgumentException('Le titulaire doit être un membre actif disposant d’un compte.');
        }
        $update = $pdo->prepare(
            'UPDATE classes SET titular_id = ? WHERE id = ? AND school_id = ?'
        );
        $update->execute([$titularId, $classId, $schoolId]);
        if ($update->rowCount() !== 1) {
            respond(404, ['error' => 'Classe introuvable.']);
        }
        audit($pdo, $user, 'Titulaire de classe modifié', 'class', $classId);
        respond(200, ['ok' => true]);
    }

    if ($path === '/api/staff' && $method === 'GET') {
        requireDirector($user);
        $query = $pdo->prepare(
            'SELECT staff.id, staff.first_name, staff.last_name, staff.email, staff.phone,
                    staff.job_title, staff.department, staff.status, staff.created_at,
                    staff.user_id, users.status AS account_status
             FROM staff LEFT JOIN users ON users.id = staff.user_id
             WHERE staff.school_id = ? ORDER BY staff.last_name, staff.first_name'
        );
        $query->execute([$schoolId]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/staff' && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $firstName = requiredText($input, 'first_name', 80);
        $lastName = requiredText($input, 'last_name', 80);
        $email = mb_strtolower(requiredText($input, 'email', 254, true));
        $phone = requiredText($input, 'phone', 40, true);
        $jobTitle = requiredText($input, 'job_title', 100);
        $department = requiredText($input, 'department', 100, true);
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException('Adresse e-mail invalide.');
        }
        $insert = $pdo->prepare(
            'INSERT INTO staff (school_id, first_name, last_name, email, phone, job_title, department)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([$schoolId, $firstName, $lastName, $email, $phone, $jobTitle, $department]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Membre du personnel ajouté', 'staff', $id);
        respond(201, ['id' => $id]);
    }
    if (preg_match('#^/api/staff/([0-9]+)/account$#', $path, $matches) === 1 && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $staffId = (int) $matches[1];
        $query = $pdo->prepare(
            'SELECT id, email, user_id FROM staff WHERE id = ? AND school_id = ? AND status = \'ACTIVE\''
        );
        $query->execute([$staffId, $schoolId]);
        $member = $query->fetch();
        if ($member === false) {
            respond(404, ['error' => 'Membre du personnel introuvable.']);
        }
        if ($member['user_id'] !== null) {
            respond(409, ['error' => 'Ce membre dispose déjà d’un compte.']);
        }
        $email = mb_strtolower(requiredText($input, 'email', 254));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException('L’adresse e-mail du compte titulaire est invalide.');
        }
        $password = temporaryPassword();
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $insert = $pdo->prepare(
                'INSERT INTO users
                 (school_id, email, first_name, last_name, password_hash, role, must_change_password)
                 SELECT school_id, ?, first_name, last_name, ?, \'CLASS_TEACHER\', 1
                 FROM staff WHERE id = ? AND school_id = ?'
            );
            $insert->execute([
                $email,
                password_hash($password, PASSWORD_DEFAULT),
                $staffId,
                $schoolId,
            ]);
            $userId = (int) $pdo->lastInsertId();
            $updateEmail = $pdo->prepare('UPDATE staff SET email = ? WHERE id = ? AND school_id = ?');
            $updateEmail->execute([$email, $staffId, $schoolId]);
            $update = $pdo->prepare('UPDATE staff SET user_id = ? WHERE id = ? AND school_id = ? AND user_id IS NULL');
            $update->execute([$userId, $staffId, $schoolId]);
            if ($update->rowCount() !== 1) {
                throw new RuntimeException('Le compte du membre du personnel a changé pendant la création.');
            }
            audit($pdo, $user, 'Compte titulaire créé', 'staff', $staffId);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        respond(201, ['email' => $email, 'initial_password' => $password]);
    }
    if (preg_match('#^/api/staff/([0-9]+)/account$#', $path, $matches) === 1 && $method === 'PATCH') {
        requireDirector($user);
        $staffId = (int) $matches[1];
        $input = readInput();
        $status = $input['status'] ?? null;
        if (!is_string($status) || !in_array($status, ['ACTIVE', 'INACTIVE'], true)) {
            throw new InvalidArgumentException('Le statut du compte est invalide.');
        }
        $query = $pdo->prepare(
            'SELECT user_id FROM staff WHERE id = ? AND school_id = ?'
        );
        $query->execute([$staffId, $schoolId]);
        $userId = $query->fetchColumn();
        if ($userId === false || $userId === null) {
            respond(404, ['error' => 'Compte titulaire introuvable.']);
        }
        $update = $pdo->prepare('UPDATE users SET status = ? WHERE id = ? AND school_id = ?');
        $update->execute([$status, $userId, $schoolId]);
        if ($status === 'INACTIVE') {
            $pdo->prepare('DELETE FROM auth_sessions WHERE user_id = ?')->execute([$userId]);
        }
        audit($pdo, $user, $status === 'ACTIVE' ? 'Compte titulaire réactivé' : 'Compte titulaire suspendu', 'staff', $staffId);
        respond(200, ['ok' => true]);
    }
    if (preg_match('#^/api/staff/([0-9]+)/account/reset-password$#', $path, $matches) === 1 && $method === 'POST') {
        requireDirector($user);
        $staffId = (int) $matches[1];
        $query = $pdo->prepare(
            'SELECT users.id, users.email
             FROM staff INNER JOIN users ON users.id = staff.user_id
             WHERE staff.id = ? AND staff.school_id = ? AND users.status = \'ACTIVE\''
        );
        $query->execute([$staffId, $schoolId]);
        $account = $query->fetch();
        if ($account === false) {
            respond(404, ['error' => 'Compte titulaire actif introuvable.']);
        }
        $password = temporaryPassword();
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $update = $pdo->prepare(
                'UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ? AND school_id = ?'
            );
            $update->execute([password_hash($password, PASSWORD_DEFAULT), $account['id'], $schoolId]);
            $pdo->prepare('DELETE FROM auth_sessions WHERE user_id = ?')->execute([$account['id']]);
            audit($pdo, $user, 'Mot de passe titulaire réinitialisé', 'staff', $staffId);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        respond(200, ['email' => $account['email'], 'initial_password' => $password]);
    }

    if ($path === '/api/attendance' && $method === 'GET') {
        $date = isset($_GET['date']) ? validDate((string) $_GET['date'], 'date') : date('Y-m-d');
        $query = $pdo->prepare(
            'SELECT students.id AS student_id, students.class_id, students.student_code, students.first_name, students.last_name,
                    classes.name AS class_name, attendance.status, attendance.note
             FROM students LEFT JOIN classes ON classes.id = students.class_id
             LEFT JOIN attendance ON attendance.student_id = students.id AND attendance.attendance_date = :attendance_date
             WHERE students.school_id = :school_id AND students.status != \'ARCHIVED\'
               AND (
                 CAST(:is_director AS INTEGER) = 1 OR EXISTS (
                   SELECT 1 FROM staff
                   WHERE staff.id = classes.titular_id AND staff.user_id = :user_id
                 )
                 AND classes.status = \'ACTIVE\'
               )
             ORDER BY classes.name, students.last_name, students.first_name'
        );
        $query->execute([
            'attendance_date' => $date,
            'school_id' => $schoolId,
            'is_director' => isDirector($user) ? 1 : 0,
            'user_id' => $user['id'],
        ]);
        respond(200, ['date' => $date, 'records' => $query->fetchAll()]);
    }
    if ($path === '/api/attendance' && $method === 'POST') {
        $input = readInput();
        $studentId = requiredInteger($input, 'student_id', 1, PHP_INT_MAX);
        $date = validDate(requiredText($input, 'date', 10), 'date');
        $status = $input['status'] ?? null;
        if (!is_string($status) || !in_array($status, ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'], true)) {
            throw new InvalidArgumentException('Le statut de présence est invalide.');
        }
        $note = requiredText($input, 'note', 500, true);
        $check = $pdo->prepare('SELECT COUNT(*) FROM students WHERE id = ? AND school_id = ?');
        $check->execute([$studentId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            throw new InvalidArgumentException('L’élève sélectionné est invalide.');
        }
        requireStudentAccess($pdo, $user, $studentId);
        $query = $pdo->prepare(
            'INSERT INTO attendance (school_id, student_id, attendance_date, status, note, recorded_by)
             VALUES (:school_id, :student_id, :attendance_date, :status, :note, :user_id)
             ON CONFLICT(student_id, attendance_date) DO UPDATE SET
                status = excluded.status, note = excluded.note, recorded_by = excluded.recorded_by,
                updated_at = CURRENT_TIMESTAMP'
        );
        $query->execute([
            'school_id' => $schoolId,
            'student_id' => $studentId,
            'attendance_date' => $date,
            'status' => $status,
            'note' => $note,
            'user_id' => $user['id'],
        ]);
        audit($pdo, $user, 'Présence mise à jour', 'attendance', $studentId);
        respond(200, ['ok' => true]);
    }
    if ($path === '/api/attendance/bulk' && $method === 'POST') {
        $input = readInput();
        $classId = requiredInteger($input, 'class_id', 1, PHP_INT_MAX);
        $date = validDate(requiredText($input, 'date', 10), 'date');
        $records = $input['records'] ?? null;
        if (!is_array($records) || count($records) < 1 || count($records) > 500) {
            throw new InvalidArgumentException('La feuille doit contenir entre 1 et 500 élèves.');
        }

        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $classCheck = $pdo->prepare(
                'SELECT COUNT(*) FROM classes WHERE id = ? AND school_id = ? AND status = \'ACTIVE\''
            );
            $classCheck->execute([$classId, $schoolId]);
            if ((int) $classCheck->fetchColumn() !== 1) {
                throw new InvalidArgumentException('La classe sélectionnée est invalide.');
            }
            requireClassAccess($pdo, $user, $classId);

            $rosterQuery = $pdo->prepare(
                'SELECT id FROM students
                 WHERE school_id = ? AND class_id = ? AND status <> \'ARCHIVED\'
                 ORDER BY id'
            );
            $rosterQuery->execute([$schoolId, $classId]);
            $rosterIds = array_map('intval', $rosterQuery->fetchAll(PDO::FETCH_COLUMN));
            if (count($records) !== count($rosterIds)) {
                throw new InvalidArgumentException('La feuille doit inclure tous les élèves actifs de cette classe.');
            }

            $roster = array_fill_keys($rosterIds, true);
            $seen = [];
            $validatedRecords = [];
            foreach ($records as $record) {
                if (!is_array($record)) {
                    throw new InvalidArgumentException('Un enregistrement de la feuille est invalide.');
                }
                $studentId = requiredInteger($record, 'student_id', 1, PHP_INT_MAX);
                if (!isset($roster[$studentId]) || isset($seen[$studentId])) {
                    throw new InvalidArgumentException('La feuille contient un élève en double ou hors de cette classe.');
                }
                $status = $record['status'] ?? null;
                if (!is_string($status) || !in_array($status, ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'], true)) {
                    throw new InvalidArgumentException('Chaque élève doit avoir un statut de présence valide.');
                }
                $note = requiredText($record, 'note', 500, true);
                $seen[$studentId] = true;
                $validatedRecords[] = [$studentId, $status, $note];
            }

            if (count($seen) !== count($roster)) {
                throw new InvalidArgumentException('La feuille ne couvre pas tous les élèves actifs de cette classe.');
            }
            $save = $pdo->prepare(
                'INSERT INTO attendance (school_id, student_id, attendance_date, status, note, recorded_by)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT(student_id, attendance_date) DO UPDATE SET
                    status = excluded.status, note = excluded.note, recorded_by = excluded.recorded_by,
                    updated_at = CURRENT_TIMESTAMP'
            );
            foreach ($validatedRecords as [$studentId, $status, $note]) {
                $save->execute([$schoolId, $studentId, $date, $status, $note, $user['id']]);
            }
            audit($pdo, $user, 'Feuille de présence enregistrée', 'class', $classId);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        respond(200, ['ok' => true, 'saved' => count($validatedRecords), 'class_id' => $classId, 'date' => $date]);
    }

    if ($path === '/api/grades' && $method === 'GET') {
        $query = $pdo->prepare(
            'SELECT grades.id, grades.subject, grades.assessment, grades.score_hundredths,
                    grades.maximum_hundredths, grades.assessed_at, students.first_name, students.last_name,
                    students.student_code, classes.name AS class_name
             FROM grades INNER JOIN students ON students.id = grades.student_id
             LEFT JOIN classes ON classes.id = students.class_id
             WHERE grades.school_id = ? AND grades.status = \'ACTIVE\'
               AND (
                 CAST(? AS INTEGER) = 1 OR EXISTS (
                   SELECT 1 FROM staff
                   WHERE staff.id = classes.titular_id AND staff.user_id = ?
                 )
                 AND classes.status = \'ACTIVE\'
               )
             ORDER BY grades.assessed_at DESC, grades.id DESC'
        );
        $query->execute([$schoolId, isDirector($user) ? 1 : 0, $user['id']]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/grades' && $method === 'POST') {
        $input = readInput();
        $studentId = requiredInteger($input, 'student_id', 1, PHP_INT_MAX);
        $subject = requiredText($input, 'subject', 100);
        $assessment = requiredText($input, 'assessment', 160);
        $score = filter_var($input['score'] ?? null, FILTER_VALIDATE_FLOAT);
        $maximum = filter_var($input['maximum'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($score === false || $maximum === false || $score < 0 || $maximum <= 0 || $score > $maximum || $maximum > 10000) {
            throw new InvalidArgumentException('La note ou le barème est invalide.');
        }
        $date = validDate(requiredText($input, 'assessed_at', 10), 'assessed_at');
        $check = $pdo->prepare('SELECT COUNT(*) FROM students WHERE id = ? AND school_id = ?');
        $check->execute([$studentId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            throw new InvalidArgumentException('L’élève sélectionné est invalide.');
        }
        requireStudentAccess($pdo, $user, $studentId);
        $insert = $pdo->prepare(
            'INSERT INTO grades
             (school_id, student_id, subject, assessment, score_hundredths, maximum_hundredths, assessed_at, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $schoolId, $studentId, $subject, $assessment, (int) round($score * 100),
            (int) round($maximum * 100), $date, $user['id'],
        ]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Résultat ajouté', 'grade', $id);
        respond(201, ['id' => $id]);
    }

    if ($path === '/api/payments' && $method === 'GET') {
        requireDirector($user);
        $query = $pdo->prepare(
            'SELECT payments.id, payments.reference, payments.description, payments.amount_minor,
                    payments.currency, payments.method, payments.paid_at,
                    students.student_code, students.first_name, students.last_name,
                    payment_reversals.id IS NOT NULL AS reversed
             FROM payments INNER JOIN students ON students.id = payments.student_id
             LEFT JOIN payment_reversals ON payment_reversals.payment_id = payments.id
             WHERE payments.school_id = ? ORDER BY payments.paid_at DESC, payments.id DESC'
        );
        $query->execute([$schoolId]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/payments' && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $studentId = requiredInteger($input, 'student_id', 1, PHP_INT_MAX);
        $description = requiredText($input, 'description', 160);
        $amountMinor = requiredInteger($input, 'amount_minor', 1, 1000000000000);
        $currency = $input['currency'] ?? $user['currency'];
        if (!in_array($currency, ['USD', 'CDF'], true)) {
            throw new InvalidArgumentException('La devise est invalide.');
        }
        $methodName = requiredText($input, 'method', 40);
        $date = validDate(requiredText($input, 'paid_at', 10), 'paid_at');
        $check = $pdo->prepare('SELECT COUNT(*) FROM students WHERE id = ? AND school_id = ?');
        $check->execute([$studentId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            throw new InvalidArgumentException('L’élève sélectionné est invalide.');
        }
        $reference = 'PAY-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $insert = $pdo->prepare(
            'INSERT INTO payments
             (school_id, student_id, reference, description, amount_minor, currency, method, paid_at, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $schoolId, $studentId, $reference, $description, $amountMinor, $currency, $methodName, $date, $user['id'],
        ]);
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Paiement enregistré', 'payment', $id);
        respond(201, ['id' => $id, 'reference' => $reference]);
    }
    if (preg_match('#^/api/payments/([0-9]+)/reverse$#', $path, $matches) === 1 && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $reason = requiredText($input, 'reason', 500);
        $paymentId = (int) $matches[1];
        $check = $pdo->prepare('SELECT COUNT(*) FROM payments WHERE id = ? AND school_id = ?');
        $check->execute([$paymentId, $schoolId]);
        if ((int) $check->fetchColumn() !== 1) {
            respond(404, ['error' => 'Paiement introuvable.']);
        }
        $insert = $pdo->prepare('INSERT INTO payment_reversals (payment_id, reason, created_by) VALUES (?, ?, ?)');
        $insert->execute([$paymentId, $reason, $user['id']]);
        audit($pdo, $user, 'Paiement annulé par contrepassation', 'payment', $paymentId);
        respond(201, ['ok' => true]);
    }

    if ($path === '/api/documents' && $method === 'GET') {
        $query = $pdo->prepare(
            'SELECT id, class_id, title, category, original_name, mime_type, size_bytes, status, created_at
             FROM documents
             WHERE school_id = ?
               AND (
                 CAST(? AS INTEGER) = 1 OR documents.class_id IS NULL OR EXISTS (
                   SELECT 1 FROM classes
                   INNER JOIN staff ON staff.id = classes.titular_id
                   WHERE classes.id = documents.class_id AND staff.user_id = ?
                     AND classes.status = \'ACTIVE\'
                 )
               )
             ORDER BY created_at DESC, id DESC'
        );
        $query->execute([$schoolId, isDirector($user) ? 1 : 0, $user['id']]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/documents' && $method === 'POST') {
        $title = trim((string) ($_POST['title'] ?? ''));
        $category = trim((string) ($_POST['category'] ?? ''));
        $classId = isset($_POST['class_id']) && $_POST['class_id'] !== ''
            ? filter_var($_POST['class_id'], FILTER_VALIDATE_INT)
            : null;
        $file = $_FILES['file'] ?? null;
        if ($title === '' || mb_strlen($title) > 160 || $category === '' || mb_strlen($category) > 80) {
            throw new InvalidArgumentException('Le titre et la catégorie du document sont obligatoires.');
        }
        if ($classId === false || (!isDirector($user) && $classId === null)) {
            throw new InvalidArgumentException('Choisissez une classe attribuée pour ce document.');
        }
        if ($classId !== null) {
            requireClassAccess($pdo, $user, (int) $classId);
        }
        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'] ?? '')) {
            throw new InvalidArgumentException('Sélectionnez un document valide.');
        }
        if ((int) $file['size'] > 10485760) {
            throw new InvalidArgumentException('Le document dépasse la limite de 10 Mo.');
        }
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $allowedMimeTypes = [
            'application/pdf', 'image/jpeg', 'image/png',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ];
        if (!is_string($mime) || !in_array($mime, $allowedMimeTypes, true)) {
            throw new InvalidArgumentException('Format non pris en charge. Utilisez PDF, JPG, PNG, DOCX ou XLSX.');
        }
        $content = file_get_contents($file['tmp_name']);
        if ($content === false) {
            throw new RuntimeException('Impossible de lire le document transmis.');
        }
        $filename = basename(str_replace('\\', '/', (string) $file['name']));
        $filename = preg_replace('/[\x00-\x1F\x7F]/', '_', $filename) ?? '';
        if ($filename === '') {
            $filename = 'document';
        }
        $insert = $pdo->prepare(
            'INSERT INTO documents
             (school_id, class_id, title, category, original_name, mime_type, size_bytes, content, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->bindValue(1, $schoolId, PDO::PARAM_INT);
        if ($classId === null) {
            $insert->bindValue(2, null, PDO::PARAM_NULL);
        } else {
            $insert->bindValue(2, (int) $classId, PDO::PARAM_INT);
        }
        $insert->bindValue(3, $title);
        $insert->bindValue(4, $category);
        $insert->bindValue(5, $filename);
        $insert->bindValue(6, $mime);
        $insert->bindValue(7, strlen($content), PDO::PARAM_INT);
        $insert->bindValue(8, $content, PDO::PARAM_LOB);
        $insert->bindValue(9, (int) $user['id'], PDO::PARAM_INT);
        $insert->execute();
        $id = (int) $pdo->lastInsertId();
        audit($pdo, $user, 'Document ajouté', 'document', $id);
        respond(201, ['id' => $id]);
    }
    if (preg_match('#^/api/documents/([0-9]+)/download$#', $path, $matches) === 1 && $method === 'GET') {
        $query = $pdo->prepare(
            'SELECT documents.class_id, documents.original_name, documents.mime_type, documents.content
             FROM documents WHERE documents.id = ? AND documents.school_id = ?
               AND (
                 CAST(? AS INTEGER) = 1 OR documents.class_id IS NULL OR EXISTS (
                   SELECT 1 FROM classes
                   INNER JOIN staff ON staff.id = classes.titular_id
                   WHERE classes.id = documents.class_id AND staff.user_id = ?
                     AND classes.status = \'ACTIVE\'
                 )
               )'
        );
        $query->execute([(int) $matches[1], $schoolId, isDirector($user) ? 1 : 0, $user['id']]);
        $document = $query->fetch();
        if ($document === false || $document['content'] === null) {
            respond(404, ['error' => 'Document introuvable.']);
        }
        $downloadName = preg_replace('/[^A-Za-z0-9._-]/', '_', $document['original_name']) ?: 'document';
        header('Content-Type: ' . $document['mime_type']);
        header(
            'Content-Disposition: attachment; filename="' . $downloadName .
            '"; filename*=UTF-8\'\'' . rawurlencode($document['original_name'])
        );
        header('Content-Length: ' . strlen($document['content']));
        header('Cache-Control: no-store');
        echo $document['content'];
        exit;
    }

    if ($path === '/api/settings' && $method === 'GET') {
        requireDirector($user);
        respond(200, [
            'organization_name' => $user['organization_name'],
            'school_name' => $user['school_name'],
            'academic_year' => $user['academic_year'],
            'currency' => $user['currency'],
            'timezone' => $user['timezone'],
        ]);
    }
    if ($path === '/api/settings' && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $organization = requiredText($input, 'organization_name', 160);
        $school = requiredText($input, 'school_name', 160);
        $academicYear = requiredText($input, 'academic_year', 20);
        $currency = $input['currency'] ?? null;
        $timezone = requiredText($input, 'timezone', 80);
        if (!in_array($currency, ['USD', 'CDF'], true) || !in_array($timezone, DateTimeZone::listIdentifiers(), true)) {
            throw new InvalidArgumentException('La devise ou le fuseau horaire est invalide.');
        }
        $query = $pdo->prepare('UPDATE schools SET name = ?, academic_year = ?, currency = ?, timezone = ? WHERE id = ?');
        $query->execute([$school, $academicYear, $currency, $timezone, $schoolId]);
        $query = $pdo->prepare('UPDATE organizations SET name = ? WHERE id = (SELECT organization_id FROM schools WHERE id = ?)');
        $query->execute([$organization, $schoolId]);
        audit($pdo, $user, 'Paramètres modifiés', 'settings', $schoolId);
        respond(200, ['ok' => true]);
    }

    if ($path === '/api/class-reports' && $method === 'GET') {
        $query = $pdo->prepare(
            'SELECT class_reports.id, class_reports.class_id, class_reports.week_start,
                    class_reports.summary, class_reports.incidents, class_reports.actions_taken,
                    class_reports.needs, class_reports.status, class_reports.director_comment,
                    class_reports.created_at, class_reports.updated_at, class_reports.reviewed_at,
                    classes.name AS class_name, submitter.first_name || \' \' || submitter.last_name AS titular_name,
                    reviewer.first_name || \' \' || reviewer.last_name AS reviewer_name
             FROM class_reports
             INNER JOIN classes ON classes.id = class_reports.class_id
             INNER JOIN users AS submitter ON submitter.id = class_reports.submitted_by
             LEFT JOIN users AS reviewer ON reviewer.id = class_reports.reviewed_by
             WHERE class_reports.school_id = ?
               AND (
                 CAST(? AS INTEGER) = 1 OR EXISTS (
                   SELECT 1 FROM staff
                   WHERE staff.id = classes.titular_id AND staff.user_id = ?
                 )
                 AND classes.status = \'ACTIVE\'
               )
             ORDER BY class_reports.week_start DESC, classes.name'
        );
        $query->execute([$schoolId, isDirector($user) ? 1 : 0, $user['id']]);
        respond(200, $query->fetchAll());
    }
    if ($path === '/api/class-reports' && $method === 'POST') {
        if (isDirector($user)) {
            throw new InvalidArgumentException('Le directeur consulte et traite les comptes rendus des titulaires.');
        }
        $input = readInput();
        $classId = requiredInteger($input, 'class_id', 1, PHP_INT_MAX);
        $weekStart = validDate(requiredText($input, 'week_start', 10), 'week_start');
        if ((int) date('N', strtotime($weekStart)) !== 1 || $weekStart > date('Y-m-d')) {
            throw new InvalidArgumentException('La semaine doit commencer un lundi qui n’est pas dans le futur.');
        }
        $summary = requiredText($input, 'summary', 2000);
        $incidents = requiredText($input, 'incidents', 3000, true);
        $actionsTaken = requiredText($input, 'actions_taken', 3000, true);
        $needs = requiredText($input, 'needs', 3000, true);
        requireClassAccess($pdo, $user, $classId);
        $pdo->exec('BEGIN IMMEDIATE TRANSACTION');
        try {
            $existing = $pdo->prepare(
                'SELECT id, submitted_by, status FROM class_reports WHERE class_id = ? AND week_start = ?'
            );
            $existing->execute([$classId, $weekStart]);
            $report = $existing->fetch();
            if ($report !== false && (
                $report['status'] !== 'SUBMITTED' ||
                (int) $report['submitted_by'] !== (int) $user['id']
            )) {
                respond(409, ['error' => 'Le compte rendu de cette classe et de cette semaine ne peut plus être modifié.']);
            }
            if ($report === false) {
                $insert = $pdo->prepare(
                    'INSERT INTO class_reports
                     (school_id, class_id, submitted_by, week_start, summary, incidents, actions_taken, needs)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $insert->execute([
                    $schoolId, $classId, $user['id'], $weekStart, $summary, $incidents, $actionsTaken, $needs,
                ]);
                $reportId = (int) $pdo->lastInsertId();
                audit($pdo, $user, 'Compte rendu hebdomadaire soumis', 'class_report', $reportId);
            } else {
                $reportId = (int) $report['id'];
                $update = $pdo->prepare(
                    'UPDATE class_reports
                     SET summary = ?, incidents = ?, actions_taken = ?, needs = ?, updated_at = CURRENT_TIMESTAMP
                     WHERE id = ? AND status = \'SUBMITTED\' AND submitted_by = ?'
                );
                $update->execute([$summary, $incidents, $actionsTaken, $needs, $reportId, $user['id']]);
                if ($update->rowCount() !== 1) {
                    respond(409, ['error' => 'Le compte rendu a été traité entre-temps et ne peut plus être modifié.']);
                }
                audit($pdo, $user, 'Compte rendu hebdomadaire modifié', 'class_report', $reportId);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
        respond(201, ['id' => $reportId]);
    }
    if (preg_match('#^/api/class-reports/([0-9]+)/review$#', $path, $matches) === 1 && $method === 'POST') {
        requireDirector($user);
        $input = readInput();
        $comment = requiredText($input, 'director_comment', 2000, true);
        $reportId = (int) $matches[1];
        $update = $pdo->prepare(
            'UPDATE class_reports
             SET status = \'REVIEWED\', director_comment = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND school_id = ? AND status = \'SUBMITTED\''
        );
        $update->execute([$comment, $user['id'], $reportId, $schoolId]);
        if ($update->rowCount() !== 1) {
            respond(404, ['error' => 'Compte rendu introuvable ou déjà traité.']);
        }
        audit($pdo, $user, 'Compte rendu de classe traité', 'class_report', $reportId);
        respond(200, ['ok' => true]);
    }

    if ($path === '/api/reports' && $method === 'GET') {
        $report = comprehensiveReportData($pdo, $user);
        $report['generated_at'] = gmdate('c');
        respond(200, $report);
    }

    if (in_array($path, [
        '/api/health', '/api/auth/status', '/api/setup', '/api/login', '/api/logout', '/api/me',
        '/api/dashboard', '/api/students', '/api/classes', '/api/staff', '/api/attendance',
        '/api/attendance/bulk', '/api/grades', '/api/payments', '/api/documents', '/api/settings', '/api/reports',
        '/api/account/password', '/api/class-reports',
    ], true)) {
        header('Allow: GET, POST');
        respond(405, ['error' => 'Méthode HTTP non autorisée.']);
    }
    respond(404, ['error' => 'Ressource introuvable.']);
} catch (InvalidArgumentException $error) {
    respond(422, ['error' => $error->getMessage()]);
} catch (PDOException $error) {
    if ((string) $error->getCode() === '23000' || (int) ($error->errorInfo[1] ?? 0) === 19) {
        respond(409, ['error' => 'Cette information existe déjà ou ne peut pas être modifiée.']);
    }
    error_log('[Kelasi API] ' . $error->getMessage());
    respond(500, ['error' => 'Erreur interne de la base de données. Consultez les journaux du serveur.']);
} catch (Throwable $error) {
    error_log('[Kelasi API] ' . $error->getMessage());
    respond(500, ['error' => 'Erreur interne de la base de données. Consultez les journaux du serveur.']);
}
