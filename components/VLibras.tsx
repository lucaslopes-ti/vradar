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

        // Load VLibras script once the page is idle so it never competes with
        // the landing page's LCP / INP.
        const script = document.createElement('script');
        script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
        script.defer = true;
        script.onload = () => {
            // @ts-expect-error - VLibras global
            new window.VLibras.Widget('https://vlibras.gov.br/app');
        };
        const loadScript = () => document.body.appendChild(script);
        const hasIdleCallback = 'requestIdleCallback' in window;
        const idleId = hasIdleCallback
            ? window.requestIdleCallback(loadScript, { timeout: 3000 })
            : window.setTimeout(loadScript, 1500);

        // Cleanup
        return () => {
            if (hasIdleCallback) {
                window.cancelIdleCallback(idleId);
            } else {
                window.clearTimeout(idleId);
            }
            container.remove();
            script.remove();
        };
    }, []);

    return null;
}
