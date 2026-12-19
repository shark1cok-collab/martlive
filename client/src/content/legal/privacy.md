## 1. Overview and Data Controller

**[COMPANY LEGAL NAME]**, trading as **Kess Market Live** ("we", "us", "our"), respects your privacy and is committed to protecting personal data in accordance with applicable data protection laws in **[JURISDICTION]** (such as GDPR, UK GDPR, CCPA/CPRA, or **[LOCAL DATA PROTECTION ACT]** as applicable).

- **Data Controller**: [COMPANY LEGAL NAME]
- **Registration No.**: [REGISTRATION NUMBER]
- **Registered Address**: [REGISTERED ADDRESS]
- **Data Protection Contact**: [PRIVACY EMAIL]

This Privacy Policy explains what personal data we collect, how we use and safeguard it, who we share it with, and the rights available to you.

## 2. Personal Data We Collect

### 2.1 Information You Provide Directly

- **Account & Profile Data**: Full name, email address, username, phone number, residential address, and hashed password.
- **Financial & Payout Data**: Investment package selections, allocation amounts, ROI snapshots, withdrawal amounts, bank name, account holder name, and bank account number.
- **Communications**: Messages submitted via the Contact form, support tickets, and ticket replies.
- **Compliance / KYC Data (when requested)**: Government-issued identification, proof of address, date of birth, and source-of-funds documentation.

### 2.2 Technical and Security Data Collected Automatically

- IP address, browser type, device metadata, request timestamps, and session cookie identifiers (used strictly for authentication and security).
- Failed login counters, lockout timestamps, and administrative audit logs (`actor_id`, `action`, `table_name`, `record_id`, timestamp) for fraud prevention and compliance accountability.

## 3. How We Use Your Data and Legal Basis

We process your personal data only for legitimate, specified purposes:

- **Contract Performance**: Creating and administering your account, tracking investment cycles, calculating expected returns, and processing eligible withdrawal requests.
- **Legal & Regulatory Compliance**: Fulfilling AML/KYC obligations, sanctions screening, tax reporting, accounting retention, and responding to lawful authority requests.
- **Security & Legitimate Interests**: Enforcing role-based access, rate limiting, preventing brute-force attacks and fraud, maintaining audit trails, and resolving customer support tickets.
- **Communications**: Sending essential service notifications (account security alerts, password reset prompts, withdrawal status updates, and policy changes).

We do **not** sell your personal data to third parties.

## 4. Cookies and Session Storage

Kess Market Live uses strictly necessary **`httpOnly` session cookies** (such as `kml_session`) to maintain authenticated user sessions securely. These cookies are protected from client-side JavaScript access to reduce XSS risks and are configured with `SameSite` and `Secure` attributes in production.

We do **not** deploy invasive third-party advertising trackers unless explicitly disclosed and consented to via a cookie preference mechanism.

## 5. Data Sharing and Third-Party Processors

We share personal data only with trusted parties under contractual confidentiality and security obligations:

- **Cloud & Database Hosting**: Managed infrastructure providers (e.g., Supabase PostgreSQL, frontend/backend hosting providers) storing encrypted data.
- **Banking & Payment Partners**: Institutions strictly required to settle approved withdrawal payouts or verify incoming deposits.
- **Identity Verification / AML Vendors**: Screening partners used to satisfy statutory KYC and sanctions obligations.
- **Legal, Audit & Regulatory Authorities**: Where required by law, court order, or regulatory supervision in **[JURISDICTION]**.

## 6. International Data Transfers

Where personal data is transferred outside **[JURISDICTION]**, we implement appropriate legal safeguards—such as Standard Contractual Clauses (SCCs) or equivalent statutory transfer mechanisms—to ensure an adequate level of protection.

## 7. Data Security Measures

We apply layered technical and organizational controls including:

- Industry-standard **bcrypt** password hashing (never storing plaintext passwords or returning password hashes in API responses).
- Parameterized SQL queries to prevent SQL injection and strict server-side input validation.
- Role-based authorization middleware (`user`, `admin`, `super_admin`) and comprehensive audit logging.
- TLS/SSL encryption in transit and restricted database access credentials stored solely in environment variables.
- Temporary account lockout and rate limiting on authentication routes.

While we take strong precautions, no internet transmission is 100% secure. You are encouraged to use a strong unique password and report suspicious activity immediately.

## 8. Data Retention

We retain personal data only as long as necessary to fulfill the purposes described in this Policy:

- **Active Account & Transaction Data**: Retained for the duration of your active relationship with the Platform.
- **Financial, AML & Audit Records**: Retained for a minimum of **[5–7 YEARS, per local law]** after account closure or transaction completion to satisfy statutory record-keeping rules.
- **Contact Form Inquiries**: Retained for up to **[24 MONTHS]** unless needed longer to resolve an active issue or legal claim.

## 9. Your Privacy Rights

Depending on your jurisdiction, you may have the right to:

- **Access** a copy of the personal data we hold about you.
- **Rectify** inaccurate or incomplete personal information (basic profile fields can also be updated directly in Account Settings).
- **Erase** personal data where no legal retention obligation applies.
- **Restrict or Object** to certain processing activities.
- **Data Portability** to receive your supplied data in a structured, machine-readable format.
- **Lodge a Complaint** with the relevant data protection supervisory authority in **[JURISDICTION]**.

To exercise any right, email **[PRIVACY EMAIL]** from your registered email address. We will respond within **[30 DAYS]** (or the statutory timeframe required by applicable law).

## 10. Children's Privacy

The Platform is strictly prohibited for individuals under **18 years of age**. We do not knowingly collect personal data from minors. If we discover an account belongs to someone under 18, we will promptly suspend and close it.

## 11. Policy Updates

We may revise this Privacy Policy from time to time and update the **"Last updated"** date at the top of this page. Material changes will be notified via email or an in-platform banner where required by law.

## 12. Contact Us

For privacy questions or data requests, contact:

- **Data Protection Officer**: [PRIVACY EMAIL]
- **Company**: [COMPANY LEGAL NAME]
- **Registered Address**: [REGISTERED ADDRESS]
