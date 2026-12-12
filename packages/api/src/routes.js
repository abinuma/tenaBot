import { Router } from 'express';
import auditRouter from './modules/audit/audit.routes.js';
import appDownloadSettingRouter from './modules/app-download-setting/app-download-setting.routes.js';
import questionSubmissionSettingRouter from './modules/question-submission-setting/question-submission-setting.routes.js';
import authRouter from './modules/auth/auth.routes.js';
import categoryRouter from './modules/category/category.routes.js';
import contentRouter from './modules/content/content.routes.js';
import languageRouter from './modules/language/language.routes.js';
import profileOptionRouter from './modules/profile-option/profile-option.routes.js';
import questionRouter from './modules/question/question.routes.js';
import staffRouter from './modules/staff/staff.routes.js';
import translationRouter from './modules/translation/translation.routes.js';
import userRouter from './modules/user/user.routes.js';
import systemTextRouter from './modules/system-text/system-text.routes.js';

const apiRouter = Router();

// API modules register here under `/api/v1`, with language and profile options available
// before user, category, content, and translation operations.
apiRouter.use('/languages', languageRouter);
apiRouter.use('/system-texts', systemTextRouter);
apiRouter.use('/profile-options', profileOptionRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/staff', staffRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/app-download-settings', appDownloadSettingRouter);
apiRouter.use('/question-submission-settings', questionSubmissionSettingRouter);
apiRouter.use('/content', contentRouter);
apiRouter.use('/translations', translationRouter);
apiRouter.use('/questions', questionRouter);
apiRouter.use('/audit-logs', auditRouter);

export default apiRouter;
