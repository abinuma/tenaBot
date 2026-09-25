import { Router } from 'express';
import languageRouter from './modules/language/language.routes.js';

const apiRouter = Router();

// Phase 4 modules register here under `/api/v1`, in dependency order:
// language → auth → staff → user → category → content → translation → question → audit → notification
apiRouter.use('/languages', languageRouter);
// apiRouter.use('/auth', authRouter);
// apiRouter.use('/staff', staffRouter);
// apiRouter.use('/users', userRouter);
// apiRouter.use('/categories', categoryRouter);
// apiRouter.use('/content', contentRouter);
// apiRouter.use('/translations', translationRouter);
// apiRouter.use('/questions', questionRouter);
// apiRouter.use('/audit-logs', auditRouter);

export default apiRouter;
