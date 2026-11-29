(() => {
  const modelContext = document.modelContext ?? navigator.modelContext;
  if (typeof modelContext?.registerTool !== 'function') return;

  const isLithuanian = document.documentElement.lang === 'lt';
  const overviewUrl = new URL(isLithuanian ? '/lt/index.md' : '/index.md', location.origin);
  const inputSchema = { type: 'object', properties: {}, additionalProperties: false };

  async function registerTools() {
    await modelContext.registerTool({
      name: 'get_starli_overview',
      description: 'Read Starli Labs services, selected work and contact details in the language of the current page.',
      inputSchema,
      annotations: { readOnlyHint: true },
      async execute(_input, { signal } = {}) {
        const response = await fetch(overviewUrl, { signal });
        if (!response.ok) return { error: 'The Starli Labs overview is temporarily unavailable.' };
        return { url: overviewUrl.href, markdown: await response.text() };
      },
    });

    await modelContext.registerTool({
      name: 'show_starli_contact',
      description: 'Open the project inquiry section on the current page and return its public email address. This action does not send email.',
      inputSchema,
      execute() {
        const contact = document.getElementById('contact');
        const email = contact.querySelector('a[href^="mailto:"]').textContent.trim();
        location.hash = contact.id;
        return { url: location.href, email };
      },
    });
  }

  registerTools().catch((error) => console.warn('Starli Labs WebMCP registration failed.', error));
})();
