const sections = [
  {
    id: "information",
    title: "Information Nudge handles",
    content: (
      <>
        <p>
          When LinkedIn Messaging is open, Nudge reads only the page information
          needed to identify the selected conversation and provide its follow-up
          features:
        </p>
        <ul>
          <li>
            the contact&apos;s name, professional title, company, LinkedIn profile
            URL, profile-image URL, conversation URL and conversation identifier;
          </li>
          <li>the latest visible message sender and timestamp metadata; and</li>
          <li>
            information entered by the user in Nudge, including follow-up dates,
            statuses, Heat, tags and notes.
          </li>
        </ul>
        <p>
          Nudge does not store or transmit LinkedIn message text. It does not
          access LinkedIn passwords, authentication cookies, payment information
          or unrelated browsing history.
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "How the information is used",
    content: (
      <p>
        The information is used only for Nudge&apos;s single purpose: maintaining a
        private follow-up list for LinkedIn Messaging. It powers contact matching,
        conversation links, follow-up dates, filters, sorting, reminders and the
        saved-contact markers shown in LinkedIn Messaging.
      </p>
    ),
  },
  {
    id: "storage",
    title: "Storage and transmission",
    content: (
      <>
        <p>
          Nudge data is stored locally in the user&apos;s current Chrome profile using
          <code> chrome.storage.local</code>. A temporarily selected contact is kept
          in <code>chrome.storage.session</code> so the side panel can focus it.
        </p>
        <p>
          Nudge has no developer-operated backend, user account, analytics service,
          advertising tracker or automatic cloud synchronization. Nudge data is not
          transmitted to the developer, sold or shared with third parties. Profile
          images continue to load from the HTTPS image URL supplied by LinkedIn.
        </p>
        <p>
          If a user exports a JSON backup, Chrome saves that file to a location
          controlled by the user. Imported backups are processed locally and replace
          current Nudge data only after confirmation.
        </p>
      </>
    ),
  },
  {
    id: "control",
    title: "Retention and user control",
    content: (
      <p>
        Data remains in the Chrome profile until the user removes individual
        contacts, chooses <strong>Delete all local data</strong> in Nudge Settings,
        clears the extension&apos;s Chrome storage or uninstalls the extension. Contacts
        can be archived without deleting them. JSON export and import let users make
        and restore their own local backups.
      </p>
    ),
  },
  {
    id: "permissions",
    title: "Permissions",
    content: (
      <ul>
        <li>
          <strong>LinkedIn site access:</strong> identifies the selected Messaging
          conversation, adds the Nudge action and saved-contact markers, and opens
          saved conversations. Site access starts on LinkedIn pages so Nudge keeps
          working when LinkedIn navigates from Feed to Messaging without reloading.
        </li>
        <li>
          <strong>Storage:</strong> keeps the user&apos;s Nudge workspace locally.
        </li>
        <li>
          <strong>Side panel:</strong> displays the workspace and opens it from the
          user-initiated Nudge button.
        </li>
        <li>
          <strong>Alarms:</strong> refreshes the Today badge after the local date
          changes.
        </li>
      </ul>
    ),
  },
  {
    id: "limited-use",
    title: "Limited Use",
    content: (
      <p>
        Nudge&apos;s use of information received from Chrome APIs and LinkedIn is
        limited to providing and improving its disclosed single-purpose follow-up
        functionality. Nudge complies with the Chrome Web Store User Data Policy,
        including the Limited Use requirements. Nudge does not use data for
        advertising, creditworthiness, data brokerage or unrelated purposes, and
        the developer does not allow humans to read user data.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <p>
        All executable code is packaged with the extension. Nudge does not download
        or execute remote code. Any profile-image request uses an HTTPS URL supplied
        by LinkedIn.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and support",
    content: (
      <>
        <p>
          Material changes to Nudge&apos;s data handling will be disclosed before the
          changed practices take effect. The effective date on this page will also
          be updated.
        </p>
        <p>
          Support and privacy requests can be sent to{" "}
          <a className="contact-link" href="mailto:landstrom.f@gmail.com">
            landstrom.f@gmail.com
          </a>
          .
        </p>
      </>
    ),
  },
];

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Nudge privacy policy">
          <img src="/nudge-icon.png" alt="" />
          <span>
            Nudge<span className="brand-dot">.</span>
          </span>
        </a>
        <a className="header-link" href="#policy">
          Privacy policy
        </a>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow">Privacy by design</div>
        <h1>
          Your follow-ups stay
          <br />
          on your device.
        </h1>
        <p className="hero-copy">
          Nudge is a local-first Chrome extension for LinkedIn Messaging. No Nudge
          account, no developer backend and no message text stored.
        </p>
        <div className="privacy-facts" aria-label="Privacy summary">
          <span>Local Chrome storage</span>
          <span>No analytics</span>
          <span>No advertising</span>
          <span>No data sales</span>
        </div>
      </section>

      <section className="policy-layout" id="policy">
        <aside>
          <p className="aside-label">Nudge Privacy Policy</p>
          <p className="updated">Last updated August 17, 2026</p>
          <nav aria-label="Policy sections">
            {sections.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {section.title}
              </a>
            ))}
          </nav>
        </aside>

        <article>
          <div className="policy-intro">
            <p>
              This policy explains what information Nudge handles, why it is needed,
              where it is stored and how users can control it.
            </p>
          </div>
          {sections.map((section) => (
            <section className="policy-section" id={section.id} key={section.id}>
              <h2>{section.title}</h2>
              {section.content}
            </section>
          ))}
          <footer>
            <p>
              Nudge is an independent product and is not affiliated with, endorsed
              by or sponsored by LinkedIn Corporation.
            </p>
            <p>© 2026 Nudge</p>
          </footer>
        </article>
      </section>
    </main>
  );
}
