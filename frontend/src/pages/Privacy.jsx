export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <h1 className="text-2xl font-bold text-pine-950 dark:text-white">Privacy Policy</h1>
      <p className="text-sm text-stone-500 dark:text-stone-400">Last updated: December 2026</p>

      <div className="space-y-4 text-sm text-stone-700 dark:text-stone-300">
        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">1. Information We Collect</h2>
          <p>
            SermonNotes collects the following information when you create an account:
          </p>
          <ul className="ml-4 list-disc space-y-1">
            <li>Your name and email address</li>
            <li>A securely hashed password</li>
            <li>Sermon recordings, transcriptions, notes, bookmarks, and Bible references you create</li>
            <li>User preferences (theme, AI provider choice)</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">2. How We Use Your Information</h2>
          <p>We use your information to:</p>
          <ul className="ml-4 list-disc space-y-1">
            <li>Provide and maintain the SermonNotes service</li>
            <li>Process your recordings and generate transcriptions (using optional third-party speech-to-text APIs)</li>
            <li>Generate AI-powered sermon insights (using optional third-party AI APIs)</li>
            <li>Improve the service and add new features</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">3. Third-Party Services</h2>
          <p>
            If you configure API keys for OpenAI, Deepgram, or Anthropic, your sermon content
            is sent to those services for transcription or insights. Those services have their
            own privacy policies. We do not send your data to any third parties unless you
            explicitly configure those API keys.
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">4. Data Storage and Security</h2>
          <p>
            Your data is stored locally on the server filesystem and an SQLite database.
            Passwords are hashed using PBKDF2 with 120,000 iterations. JWT tokens are used
            for authentication. In a production deployment, we recommend using a managed
            database, object storage for audio files, and HTTPS encryption.
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">5. Your Rights</h2>
          <p>You have the right to:</p>
          <ul className="ml-4 list-disc space-y-1">
            <li>Access, download, or delete your personal data</li>
            <li>Update your account information</li>
            <li>Delete your account and all associated data</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">6. Cookies</h2>
          <p>
            SermonNotes uses localStorage in your browser to store your authentication token
            and theme preference. We do not use tracking cookies or third-party analytics by default.
          </p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-pine-950 dark:text-white">7. Contact</h2>
          <p>
            For questions about this privacy policy or your data, contact the administrator
            through the contact information provided by your organization.
          </p>
        </section>
      </div>
    </div>
  )
}
