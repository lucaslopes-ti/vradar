const { put } = require('@vercel/blob');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

function parseArgs() {
    const args = process.argv.slice(2);
    const opts = {
        filePath: null,
        allowOverwrite: false,
        addRandomSuffix: false,
        name: null,
    };

    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '--overwrite' || a === '--allow-overwrite') {
            opts.allowOverwrite = true;
        } else if (a === '--add-suffix') {
            opts.addRandomSuffix = true;
        } else if (a === '--name') {
            opts.name = args[i + 1];
            i++;
        } else if (!opts.filePath) {
            opts.filePath = a;
        }
    }

    if (!opts.filePath) {
        opts.filePath = path.join(process.env.HOME, 'Downloads', 'VRadar_Setup.zip');
    }

    return opts;
}

async function upload(filePathArg, options = {}) {
    const parsed = filePathArg ? { filePath: filePathArg, ...options } : parseArgs();

    const filePath = parsed.filePath;

    if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        process.exit(1);
    }

    console.log(`Uploading ${filePath}...`);

    const fileBuffer = fs.readFileSync(filePath);

    const fileName = parsed.name || path.basename(filePath) || 'VRadar_Setup.zip';

    const putOptions = {
        access: 'public',
        contentType: 'application/zip',
    };

    if (parsed.allowOverwrite) putOptions.allowOverwrite = true;
    if (parsed.addRandomSuffix) putOptions.addRandomSuffix = true;

    const { url } = await put(fileName, fileBuffer, putOptions);

    console.log('Upload successful!');
    console.log('File URL:', url);
    console.log('\nAdd this to Vercel environment variables:');
    console.log(`VRADAR_DOWNLOAD_URL=${url}`);

    return { url };
}

module.exports = { upload };

if (require.main === module) {
    upload().catch(console.error);
}
