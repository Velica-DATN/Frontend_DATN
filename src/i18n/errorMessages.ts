const errors: ReadonlyMap<string, { vi: string; en: string }> = new Map(Object.entries({
  RUBRIC_SCORE_OUT_OF_RANGE: { vi: 'Điểm tiêu chí phải nằm trong khoảng đã cấu hình của rubric.', en: 'The criterion score must fall within a configured rubric range.' },
  VALIDATION_FAILED: { vi: 'Hãy kiểm tra lại các trường đã nhập.', en: 'Review the information you entered.' },
  AUTH_REQUIRED: { vi: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.', en: 'Your session has expired. Sign in again.' },
  FORBIDDEN: { vi: 'Bạn không có quyền thực hiện thao tác này.', en: 'You do not have permission to perform this action.' },
  CONFLICT: { vi: 'Dữ liệu đã thay đổi. Hãy tải lại trước khi thao tác.', en: 'The data has changed. Reload before trying again.' },
  SERVICE_UNAVAILABLE: { vi: 'Dịch vụ tạm thời không khả dụng. Hãy thử lại sau.', en: 'The service is temporarily unavailable. Try again later.' },
  INVALID_CREDENTIALS: { vi: 'Tài khoản hoặc mật khẩu không chính xác.', en: 'Incorrect username or password.' },
  SESSION_ALREADY_ACTIVE: { vi: 'Tài khoản đã có phiên Web đang hoạt động.', en: 'This account already has an active web session.' },
  OTP_COOLDOWN: { vi: 'Vui lòng chờ {seconds} giây trước khi yêu cầu mã mới.', en: 'Wait {seconds} seconds before requesting a new code.' },
  OTP_EXPIRED: { vi: 'Mã xác thực đã hết hạn. Hãy yêu cầu mã mới.', en: 'The verification code has expired. Request a new code.' },
  OTP_LOCKED: { vi: 'Bạn đã nhập sai quá nhiều lần. Hãy yêu cầu mã mới.', en: 'Too many incorrect attempts. Request a new code.' },
  OTP_INVALID: { vi: 'Mã xác thực không chính xác.', en: 'The verification code is incorrect.' },
  OTP_INVALID_WITH_ATTEMPTS: { vi: 'Mã không chính xác. Số lần thử còn lại: {remaining}.', en: 'Incorrect code. Attempts remaining: {remaining}.' },
  PASSWORD_RESET_EXPIRED: { vi: 'Phiên đặt lại mật khẩu đã hết hạn. Hãy gửi yêu cầu mới.', en: 'The password reset session has expired. Request a new reset.' },
  EMAIL_ALREADY_REGISTERED: { vi: 'Email này đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.', en: 'This email is already registered. Sign in or reset your password.' },
  CURRENT_PASSWORD_INVALID: { vi: 'Mật khẩu hiện tại không chính xác.', en: 'The current password is incorrect.' },
  PASSWORD_UNCHANGED: { vi: 'Mật khẩu mới phải khác mật khẩu hiện tại.', en: 'Choose a password different from your current one.' },
  ACCOUNT_NOT_FOUND: { vi: 'Không tìm thấy tài khoản.', en: 'Account not found.' },
  SYLLABUS_UNAVAILABLE: { vi: 'Đề cương không còn khả dụng.', en: 'This syllabus is no longer available.' },
  RUBRIC_UNAVAILABLE: { vi: 'Rubric không còn khả dụng.', en: 'This rubric is no longer available.' },
  ASSESSMENT_EMPTY: { vi: 'Đề thi chưa có câu hỏi.', en: 'This assessment has no questions.' },
  GRADEBOOK_LOCKED: { vi: 'Sổ điểm đang khóa. Hãy mở lại sổ để tiếp tục.', en: 'The gradebook is locked. Reopen it to continue.' },
}));

export function getErrorTemplate(code: string, language: 'vi' | 'en') {
  return errors.get(code)?.[language];
}
