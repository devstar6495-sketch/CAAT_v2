export function GovUkFooter() {
  return (
    <footer className="bg-[#f3f2f1] border-t border-[#b1b4b6] mt-10 text-[#0b0c0c]">
      <div className="max-w-[1440px] mx-auto px-4 py-8 flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="font-bold">Aegis CAAT · SDD v1.2.0 (GOV.UK Design System)</span>
            <span className="text-[#505a5f]">JSP 440 Leaflet 5C (Secure by Design)</span>
            <span className="text-[#505a5f]">JSP 604 · NCSC CAF · NIST OSCAL 1.1.2</span>
          </div>
          <p className="text-xs text-[#505a5f] leading-relaxed">
            Ministry of Defence Cyber Assurance &amp; Accreditation Tooling prototype running on sovereign UK Google Cloud
            Platform (<code className="font-mono">europe-west2</code> London) with synthetic demonstration data. All
            content is available under the Open Government Licence v3.0, except where otherwise stated.
          </p>
        </div>

        <div className="text-right text-xs text-[#505a5f] space-y-1">
          <div className="font-bold text-[#0b0c0c]">© Crown copyright</div>
          <div>Ministry of Defence · UK Strategic Command</div>
        </div>
      </div>
    </footer>
  );
}
