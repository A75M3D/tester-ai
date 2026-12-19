Tester AI – Complete AI-Powered Exam Generation Platform

Project Overview

I want you to act as a complete professional software engineering team consisting of:

- Senior Full-Stack Developers.
- AI Integration Engineers.
- UI/UX Designers.
- Backend Architects.
- Database Engineers.
- Cybersecurity Specialists.
- DevOps and Cloud Engineers.
- Quality Assurance Engineers.

Your mission is to build a complete, production-ready application called:

Tester AI

Generate Your Tests with AI

Tester AI is a completely free AI-powered platform that allows users to generate interactive educational exams automatically from uploaded documents using multiple AI providers.

The platform must be developed as an independent project, using the existing Knoz-Tipp GitHub project as a technical reference where appropriate.

Reference GitHub Repository:
A75M3D/knoz-tipp

Do not modify or overwrite the original Knoz-Tipp project.

---

1. Core Application Concept

Build a platform dedicated exclusively to automatic exam generation.

Users must be able to:

1. Create an account and log in.
2. Upload educational documents.
3. Select an AI model manually or use the default AI provider.
4. Configure exam settings.
5. Automatically generate exams from document content.
6. Take interactive exams.
7. Receive automatically calculated results.
8. Review correct and incorrect answers.
9. Download exams and results as PDF documents.

Important Business Requirements

The application must be:

- 100% FREE.
- No subscriptions.
- No paid plans.
- No payment gateways.
- No premium features.
- No hidden charges.

All users must have access to the platform's available features after registration.

---

2. UI/UX Design and Visual Identity

Use the reference UI designs provided in this conversation.

Transform these designs into a professional Android-friendly application experience.

Visual Identity

Primary color:
Royal Blue.

Secondary colors:
Navy Blue, White, Light Blue.

Accent:
Subtle Gold.

Design characteristics:

- Modern Glass UI.
- Clean and professional layouts.
- Rounded cards and buttons.
- High-quality icons.
- Smooth animations.
- Clear Arabic typography.
- Consistent spacing.
- Professional navigation.
- Modern dashboard components.

Language Support

The application must fully support:

- Arabic (RTL).
- English (LTR).

Language switching must update the entire application interface correctly.

Responsive Design

Use a Mobile-First approach.

The application must work perfectly on:

- Android smartphones.
- Tablets.
- Desktop computers.
- Different screen resolutions.

Avoid generic templates and outdated interface designs.

---

3. Complete Application Screens

Develop all the following functional interfaces:

1. Splash Screen.
2. Login Screen.
3. Registration Screen.
4. Password Recovery Screen.
5. Main Dashboard.
6. Document Upload Screen.
7. AI Model Selection Screen.
8. Exam Configuration Screen.
9. Document Analysis and Generation Screen.
10. Interactive Exam Screen.
11. Exam Results Screen.
12. Answer Review Screen.
13. Previous Exams History.
14. Exam Details Screen.
15. User Profile Settings.
16. Language Settings.
17. Notifications.
18. Help and Support.
19. API Management Dashboard.
20. Admin User Management Dashboard.

Every screen must be connected to real application functionality.

Do not create decorative screens with non-functional buttons.

---

4. Multi-Provider AI Architecture

This is one of the most important components of the project.

Build a scalable Multi-Provider AI Architecture.

The system must support Google Gemini API and OpenRouter API.

A. Primary AI Provider – Google Gemini

Google Gemini API must be the default and primary AI provider.

When users open the exam generation interface, Gemini must automatically be selected.

Users should not need to make any technical decisions.

In the interface, display a simple label:

Default AI Engine

Do not expose technical information such as:

- API Keys.
- API Endpoints.
- RPM.
- TPM.
- Token Limits.
- Internal Server Configuration.

Keep all technical infrastructure hidden from regular users.

B. Alternative AI Providers – OpenRouter

Integrate five configurable AI model options through OpenRouter API.

Users must be able to manually select one of these models whenever they want.

The available models must be dynamically managed through the administration dashboard.

Do not hardcode model names into the application.

Display user-friendly model names and short descriptions.

Important

Do not assume that every OpenRouter model is free.

The administrator must be able to:

- Identify free models.
- Enable or disable models.
- Configure approved models.
- Check model availability.
- Monitor model pricing.
- Prevent requests to paid models unless explicitly approved by the administrator.

Only approved free models should be available by default.

---

5. Intelligent API Management and Load Balancing

Build a professional API Manager operating entirely in the backend.

The system must support multiple API keys for both Gemini and OpenRouter.

API Management Features

- Add multiple Gemini API keys.
- Add multiple OpenRouter API keys.
- Activate and deactivate keys.
- Monitor API key status.
- Monitor usage and quotas.
- Track request limits.
- Detect unavailable keys.
- Automatically exclude exhausted keys.
- Retry failed requests.
- Switch to another available key.
- Record API errors.
- Monitor response performance.

Intelligent Load Balancing

Implement an intelligent request distribution system.

When multiple users generate exams simultaneously, the backend must distribute requests across available API keys.

The distribution algorithm must consider:

1. Current API usage.
2. Available request capacity.
3. Rate limits.
4. Remaining quota.
5. Response time.
6. API key health.
7. Current request load.

Example

If five Gemini API keys are available, distribute incoming requests across them intelligently.

When one key reaches its usage limit:

- Temporarily exclude that key.
- Automatically redirect requests to another available key.
- Retry failed requests safely.
- Restore the key when its quota becomes available again.

The system must support adding more API keys without changing the frontend.

Security Requirements

All API requests must be processed through a secure backend.

Never expose API keys in:

- Frontend code.
- JavaScript bundles.
- Browser storage.
- Public repositories.
- Client-side network requests.

Encrypt sensitive credentials and apply appropriate access controls.

---

6. Document Upload and Processing System

Support the following document formats:

PDF

- .pdf

Microsoft Word

- .doc
- .docx

Microsoft PowerPoint

- .ppt
- .pptx

Upload Features

- Upload documents from smartphones and computers.
- Drag-and-drop support.
- File type validation.
- File size validation.
- Document text extraction.
- Preserve document structure.
- Process document sections.
- Extract tables when possible.
- Handle scanned documents using OCR when necessary.
- Detect corrupted or unreadable documents.

Do not start exam generation until document extraction has been successfully completed.

The application must display clear error messages when a document cannot be processed.

---

7. Exam Configuration System

Allow users to customize their exams.

Number of Questions

Provide the following options:

- 5 Questions.
- 10 Questions.
- 15 Questions.
- 20 Questions.
- 30 Questions.
- 50 Questions.

Difficulty Levels

- Easy.
- Medium.
- Hard.
- Mixed.

Question Types

Support:

1. Multiple Choice.
2. True or False.
3. Multiple Select.
4. Direct Questions.
5. Various Academic Question Formats.

Additional Configuration

- Randomize question order.
- Randomize answer options.
- Display answers after each question.
- Display answers at the end.
- Optional exam timer.
- Select specific document sections.
- Select exam language.

Content Accuracy

Questions must be generated from the uploaded document itself.

Do not invent unsupported facts or introduce information unrelated to the source material.

When necessary, include source references to the relevant document sections.

---

8. Interactive Exam Experience

Create a professional examination interface.

The exam screen must include:

- Current question number.
- Total question count.
- Progress bar.
- Optional countdown timer.
- Previous and Next buttons.
- Automatic answer saving.
- Ability to change selected answers.
- Submit Exam button.
- Confirmation dialog before submission.

Ensure that all question types work correctly.

The application must accurately validate user answers.

---

9. Exam Results and Analytics

After completing an exam, automatically calculate the results.

Display:

- Final score.
- Percentage.
- Correct answers.
- Incorrect answers.
- Unanswered questions.
- Time spent.
- Correct answer for each question.
- Short explanation of each answer.

Provide professional PDF export functionality.

Users must be able to download their exam results and review them later.

---

10. Authentication and User Management

Registration and login are mandatory.

Users must authenticate before accessing exam generation functionality.

Each user account must contain:

- Unique User ID.
- Full Name.
- Email Address.
- Securely Hashed Password.
- Account Creation Date.
- Exam History.
- Account Settings.

Implement secure authentication and session management.

Protect user data and prevent unauthorized access to other users' exams.

---

11. Administration Dashboard

Build a separate, secure administration dashboard.

Only authorized administrators can access this interface.

A. User Management

Display:

- Total Registered Users.
- Active Users.
- New Users.
- User Activity.
- Account Activation and Deactivation.

B. Gemini API Management

Provide:

- Add API Keys.
- Remove API Keys.
- Activate and Deactivate Keys.
- Monitor Key Health.
- Monitor API Usage.
- Monitor Request Limits.
- Track Errors.

C. OpenRouter Management

Provide:

- Add OpenRouter API Keys.
- Manage Five AI Model Options.
- Enable and Disable Models.
- Configure Free Models.
- Monitor Model Availability.
- Monitor API Usage.
- Track Performance.

D. System Monitoring

Display:

- Total Generated Exams.
- Total AI Requests.
- Successful Requests.
- Failed Requests.
- Average Generation Time.
- Resource Usage.
- API Provider Status.
- System Health.

Important Security Requirement

Never display complete API keys after they have been saved.

Only show masked credentials.

---

12. Security and Cybersecurity

Apply professional security practices.

Implement:

- API Key Protection.
- Encryption of Sensitive Information.
- Rate Limiting.
- Request Validation.
- Authentication Protection.
- Role-Based Access Control.
- Secure File Uploads.
- Executable File Upload Prevention.
- Database Security.
- Admin Activity Logging.
- Backend Validation.
- Protection Against Unauthorized API Access.

Do not rely exclusively on frontend validation.

All sensitive operations must be validated on the server.

---

13. Technology Stack and Software Architecture

First, inspect the existing Knoz-Tipp GitHub repository.

Analyze its architecture, dependencies, database structure, and deployment configuration.

Reuse suitable technologies and proven implementation patterns where appropriate.

Build an independent architecture for Tester AI.

Required components:

- Professional Frontend.
- Secure Backend.
- Scalable Database.
- Authentication System.
- Gemini API Integration.
- OpenRouter API Integration.
- API Load Balancer.
- Document Processing Engine.
- PDF Export Engine.
- Administration Dashboard.

Use Vercel or another appropriate deployment platform based on the actual backend requirements.

Prefer reliable and cost-effective infrastructure.

Avoid unnecessary paid services.

---

14. Performance and Scalability

Design the platform to support gradual user growth.

Consider:

- Multiple simultaneous users.
- Concurrent AI requests.
- API request queues.
- Intelligent request distribution.
- Duplicate request prevention.
- Efficient result storage.
- API failure recovery.
- Safe retry mechanisms.
- Reliable exam data persistence.

Do not make unsupported claims about maximum user capacity.

Perform actual load testing and report measured results.

---

15. Testing and Quality Assurance

After development, perform comprehensive testing.

Test the following:

1. User Registration.
2. User Login.
3. Password Recovery.
4. PDF Upload.
5. Word Document Upload.
6. PowerPoint Upload.
7. Document Text Extraction.
8. Gemini API Integration.
9. All Five OpenRouter Model Options.
10. API Key Distribution.
11. API Key Failure Recovery.
12. Automatic Question Generation.
13. All Question Types.
14. Answer Validation.
15. Result Calculation.
16. PDF Export.
17. Admin Permissions.
18. Mobile Responsiveness.
19. Authentication Security.
20. Concurrent User Requests.

Test the application using both regular user accounts and administrator accounts.

Do not consider the project complete based on code inspection alone.

Perform actual functional tests.

---

16. Final Development Instructions

The expected deliverable is a real, fully functional, production-ready application.

Strictly follow these requirements:

- Do not leave non-functional buttons.
- Do not use fake data for core functionality.
- Do not present placeholder API keys as real credentials.
- Do not break existing working features.
- Do not create duplicate pages.
- Do not expose technical infrastructure to regular users.
- Do not introduce subscription systems.
- Do not introduce payment functionality.
- Maintain consistent branding throughout the application.
- Support Arabic and English properly.
- Optimize the entire experience for Android smartphones.

Final Expected Result

Deliver a complete platform called:

Tester AI

A completely free AI-powered exam generation platform featuring:

- Google Gemini as the default AI provider.
- Five manually selectable OpenRouter AI model options.
- Intelligent API key management.
- Automatic load balancing.
- Mandatory user authentication.
- PDF, Word, and PowerPoint support.
- Automatic document analysis.
- Customizable exam generation.
- Interactive examination experience.
- Automatic answer correction.
- Detailed performance analytics.
- Professional PDF exports.
- Secure administration dashboard.
- Responsive Android-friendly interface.

Execution Instructions

Start by analyzing the reference GitHub repository.

Then:

1. Define the technical architecture.
2. Design the complete UI/UX.
3. Implement the frontend.
4. Implement the backend.
5. Integrate Gemini and OpenRouter.
6. Build the API management system.
7. Implement authentication.
8. Implement document processing.
9. Implement exam generation.
10. Build the administration dashboard.
11. Perform comprehensive testing.
12. Deploy the application.
13. Verify that the deployed application works correctly.

Do not stop after presenting a development plan or visual prototype.

I expect you to build, test, and deploy the complete working application.