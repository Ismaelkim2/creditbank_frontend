
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';

@Component({
    selector: 'app-contact',
    templateUrl: './contact.component.html',
    styleUrl: './contact.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ContactComponent {

  currentYear = new Date().getFullYear();

  enquirySubmitted = false;
  submissionMessage = '';

  enquiryTypes = [
    'General Enquiry',
    'Product Demonstration',
    'Property Management',
    'Pricing & Subscription',
    'Technical Support',
    'Partnership Opportunity',
    'Other'
  ];

  constructor(
    private title: Title,
    private meta: Meta
  ) {
    this.title.setTitle(
      'Contact CrediCore | Property Management Software Kenya'
    );

    this.meta.updateTag({
      name: 'description',
      content:
        'Contact CrediCore for property management platform enquiries, product demonstrations, pricing information and support.'
    });
  }

  submitEnquiry(event: Event): void {
    event.preventDefault();

    const form = event.target as HTMLFormElement;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    this.enquirySubmitted = false;
    this.submissionMessage =
      'Your enquiry form is ready. Message delivery will be enabled once the contact submission service is connected.';
  }

  resetForm(form: HTMLFormElement): void {
    form.reset();
    this.submissionMessage = '';
    this.enquirySubmitted = false;
  }

  mobileMenuOpen = false;

toggleMobileMenu(): void {
  this.mobileMenuOpen = !this.mobileMenuOpen;
}

closeMobileMenu(): void {
  this.mobileMenuOpen = false;
}

}
