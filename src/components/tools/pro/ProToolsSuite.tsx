import {
  InvoiceGeneratorTool,
  PassportPhotoMakerTool,
  ResumeBuilderTool,
  SignatureMakerTool,
} from './DocumentProTools';
import {
  LoanEmiCalculatorTool,
  SalaryZakatCalculatorTool,
  SocialMediaResizerTool,
  WhatsAppLinkGeneratorTool,
} from './UtilityProTools';

export default function ProToolsSuite({ slug }: { slug: string }) {
  switch (slug) {
    case 'invoice-generator':
      return <InvoiceGeneratorTool />;
    case 'resume-builder':
      return <ResumeBuilderTool />;
    case 'signature-maker':
      return <SignatureMakerTool />;
    case 'passport-photo-maker':
      return <PassportPhotoMakerTool />;
    case 'salary-zakat-calculator':
      return <SalaryZakatCalculatorTool />;
    case 'loan-emi-calculator':
      return <LoanEmiCalculatorTool />;
    case 'whatsapp-link-generator':
      return <WhatsAppLinkGeneratorTool />;
    case 'social-media-resizer':
      return <SocialMediaResizerTool />;
    default:
      return <InvoiceGeneratorTool />;
  }
}
