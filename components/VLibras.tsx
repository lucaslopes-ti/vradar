'use client';

import { useEffect } from 'react';

export default function VLibras() {
    useEffect(() => {
        // Create the VLibras container
        const container = document.createElement('div');
        container.setAttribute('vw', '');
        container.className = 'enabled';

        const accessButton = document.createElement('div');
        accessButton.setAttribute('vw-access-button', '');
        accessButton.className = 'active';

        const pluginWrapper = document.createElement('div');
        pluginWrapper.setAttribute('vw-plugin-wrapper', '');

        const topWrapper = document.createElement('div');
        topWrapper.className = 'vw-plugin-top-wrapper';

        pluginWrapper.appendChild(topWrapper);
        container.appendChild(accessButton);
        container.appendChild(pluginWrapper);
        document.body.appendChild(container);

        // Load VLibras script
        const script = document.createElement('script');
        script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
        script.defer = true;
        script.onload = () => {
            // @ts-expect-error - VLibras global
            new window.VLibras.Widget('https://vlibras.gov.br/app');
        };
        document.body.appendChild(script);

        // Cleanup
        return () => {
            container.remove();
            script.remove();
        };
    }, []);

    return null;
}
