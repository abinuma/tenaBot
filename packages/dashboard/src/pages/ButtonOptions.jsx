import AppDownloadSettings from './AppDownloadSettings.jsx';
import QuestionSubmissionSettings from './QuestionSubmissionSettings.jsx';

export default function ButtonOptions() {
  return (
    <div className="space-y-7">
      <header>
        <h1 className="m-0 font-serif text-3xl font-medium text-ink">Button options</h1>
        <p className="mb-0 mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
          Configure the app download and question / idea buttons shown under selected categories.
        </p>
      </header>
      <div className="space-y-10">
        <AppDownloadSettings />
        <QuestionSubmissionSettings />
      </div>
    </div>
  );
}
