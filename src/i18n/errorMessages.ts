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

  // Demo auth errors
  DEMO_DISABLED: { vi: 'Khu vực demo hiện đang tắt.', en: 'The demo area is currently disabled.' },
  GOOGLE_AUTH_DENIED: { vi: 'Google không cấp quyền. Bạn có thể thử lại.', en: 'Google authorization was denied. You can try again.' },
  GOOGLE_AUTH_UNLINKED: { vi: 'Không thể đối chiếu tài khoản với email Google.', en: 'Could not match an account to this Google email.' },

  // Appeal state reasons
  GRADES_NOT_PUBLISHED: { vi: 'Kết quả bài thi chưa được công bố.', en: 'Exam results have not been published yet.' },
  APPEAL_ALREADY_SUBMITTED: { vi: 'Bạn đã gửi đơn cho bài thi này.', en: 'You have already submitted a grade appeal for this exam.' },
  APPEAL_WINDOW_EXPIRED: { vi: 'Đã hết hạn gửi đơn phúc khảo.', en: 'The grade appeal submission window has closed.' },
  APPEAL_ALREADY_RESOLVED: { vi: 'Đơn phúc khảo đã được xử lý.', en: 'This grade appeal has already been resolved.' },

  // Domain validation rules
  SYLLABUS_CODE_NAME_REQUIRED: { vi: 'Cần có mã và tên học phần.', en: 'Course code and name are required.' },
  SYLLABUS_CLO_REQUIRED: { vi: 'Cần ít nhất một CLO có mã và mô tả.', en: 'At least one learning outcome (CLO) with code and description is required.' },
  SYLLABUS_CLO_DUPLICATE: { vi: 'Mã CLO phải duy nhất trong đề cương.', en: 'CLO codes must be unique within the syllabus.' },
  SYLLABUS_WEIGHT_INVALID: { vi: 'Mỗi hạng mục phải có tên, trọng số dương và tổng trọng số phải bằng 100%.', en: 'Each assessment item needs a name, positive weight, and total weights must equal 100%.' },
  SYLLABUS_ITEM_ORDER_DUPLICATE: { vi: 'Số thứ tự hạng mục phải duy nhất.', en: 'Assessment item numbers must be unique.' },
  SYLLABUS_ASSESSMENT_UNKNOWN_CLO: { vi: 'Hạng mục "{category}" tham chiếu CLO không có trong đề cương.', en: 'Assessment item "{category}" references a CLO not defined in this syllabus.' },
  QUESTION_CONTENT_REQUIRED: { vi: 'Cần nhập nội dung câu hỏi.', en: 'Question content is required.' },
  QUESTION_ESSAY_RUBRIC_REQUIRED: { vi: 'Cần chọn rubric cho câu tự luận.', en: 'A grading rubric is required for essay questions.' },
  QUESTION_FILL_BLANK_REQUIRED: { vi: 'Cần ít nhất một đáp án điền khuyết hợp lệ.', en: 'At least one valid fill-in-the-blank answer is required.' },
  QUESTION_OPTIONS_MIN: { vi: 'Cần ít nhất hai phương án có nội dung.', en: 'At least two non-empty answer options are required.' },
  QUESTION_OPTIONS_DUPLICATE: { vi: 'Các phương án phải khác nhau.', en: 'Answer options must be distinct.' },
  QUESTION_MULTI_CORRECT_MIN: { vi: 'Câu nhiều lựa chọn cần ít nhất hai đáp án đúng.', en: 'Multiple-answer questions require at least two correct options.' },
  QUESTION_SINGLE_CORRECT: { vi: 'Cần chọn đúng một đáp án.', en: 'Exactly one correct answer must be selected.' },
  QUESTION_TRUE_FALSE_TWO: { vi: 'Câu đúng/sai cần đúng hai phương án.', en: 'True/False questions must have exactly two options.' },
  RUBRIC_CRITERIA_REQUIRED: { vi: 'Rubric cần ít nhất một tiêu chí.', en: 'A rubric requires at least one criterion.' },
  RUBRIC_CRITERION_INVALID: { vi: 'Mỗi tiêu chí cần tên, điểm tối đa dương và ít nhất hai mức trong thang điểm.', en: 'Each criterion needs a name, positive max points, and at least two scoring levels.' },
  RUBRIC_LEVEL_OVERLAP: { vi: 'Các khoảng điểm trong cùng một tiêu chí không được trùng nhau.', en: 'Score ranges within the same criterion cannot overlap.' },
  RUBRIC_WEIGHT_TOTAL: { vi: 'Nếu khai báo trọng số rubric, tổng trọng số phải bằng 100%.', en: 'When rubric weights are specified, they must total 100%.' },

  // Image file validation rules
  IMAGE_INVALID_TYPE: { vi: 'Chọn tệp PNG, JPG, WebP hoặc GIF.', en: 'Select a PNG, JPG, WebP, or GIF image file.' },
  IMAGE_INVALID_SIZE: { vi: 'Tệp ảnh phải có dữ liệu và không vượt quá 5 MB.', en: 'Image file must not be empty or exceed 5 MB.' },
  IMAGE_SIGNATURE_MISMATCH: { vi: 'Nội dung tệp không khớp định dạng ảnh.', en: 'File contents do not match the declared image format.' },

  // Dynamic mock domain errors
  QUESTION_LEVEL_IN_USE: { vi: 'Mức độ câu hỏi "{name}" đang được sử dụng trong {count} câu hỏi. Không thể xóa!', en: 'Difficulty level "{name}" is currently used by {count} question(s) and cannot be deleted.' },
  QUESTION_IN_USE_IN_DRAFTS: { vi: 'Câu hỏi đang dùng trong đề nháp: {titles}.', en: 'Question is currently used in draft exam(s): {titles}.' },
}));

export function getErrorTemplate(code: string, language: 'vi' | 'en') {
  return errors.get(code)?.[language];
}
