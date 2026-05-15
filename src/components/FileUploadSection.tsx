import FileUpload from "./FileUpload";

export default function FileUploadSection() {
  return (
    <section id="upload" className="py-20 px-6 bg-slate-50">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-slate-900 mb-3">Analyze Your Document</h2>
          <p className="text-slate-500">Upload a PDF or TXT file. Results ready in under a minute.</p>
        </div>
        <FileUpload />
      </div>
    </section>
  );
}
