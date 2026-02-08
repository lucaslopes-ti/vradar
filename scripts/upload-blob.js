const { put } = require('@vercel/blob');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

async function upload() {
    const filePath = process.argv[2] || path.join(process.env.HOME, 'Downloads', 'VRadar_Setup.zip');

    if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        process.exit(1);
    }

    console.log(`Uploading ${filePath}...`);

    const fileBuffer = fs.readFileSync(filePath);

    const { url } = await put('VRadar_Setup.zip', fileBuffer, {
        access: 'public',
        contentType: 'application/zip'
    });

    console.log('Upload successful!');
    console.log('File URL:', url);
    console.log('\nAdd this to Vercel environment variables:');
    console.log(`VRADAR_DOWNLOAD_URL=${url}`);
}

upload().catch(console.error);
