const fs = require('fs');

const ptPath = './messages/pt.json';
const enPath = './messages/en.json';

const pt = JSON.parse(fs.readFileSync(ptPath, 'utf8'));
const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));

if (!pt.championship.videos) pt.championship.videos = {};
if (!en.championship.videos) en.championship.videos = {};

pt.championship.videos.status = {
    missing: 'Aguardando vídeo',
    pending: 'Em revisão',
    approved: 'Aprovado',
    rejected: 'Rejeitado',
    deleted: 'Removido'
};

en.championship.videos.status = {
    missing: 'Awaiting video',
    pending: 'In review',
    approved: 'Approved',
    rejected: 'Rejected',
    deleted: 'Deleted'
};

if (!pt.championship.success) pt.championship.success = {};
if (!en.championship.success) en.championship.success = {};

pt.championship.success = {
    ...pt.championship.success,
    nextStep: "Próximo passo: enviar vídeos em Libras",
    description: "Sua inscrição foi paga. Agora, todos os jogadores precisam enviar seus vídeos de verificação.",
    button: "Acessar portal de vídeos"
};

en.championship.success = {
    ...en.championship.success,
    nextStep: "Next step: send Libras videos",
    description: "Your registration is paid. Now, all players must submit their verification videos.",
    button: "Access video portal"
};

if (!pt.championship.validation) pt.championship.validation = {};
if (!en.championship.validation) en.championship.validation = {};

pt.championship.validation = {
    required: "Campo obrigatório",
    emailInvalid: "E-mail inválido",
    minPlayers: "Você precisa adicionar pelo menos o líder e 4 titulares",
    discordFormat: "O Discord deve ser no formato nome#1234 ou apenas nome"
};

en.championship.validation = {
    required: "Required field",
    emailInvalid: "Invalid email",
    minPlayers: "You must add at least the leader and 4 starters",
    discordFormat: "Discord must be in the format name#1234 or just name"
};

fs.writeFileSync(ptPath, JSON.stringify(pt, null, 2) + '\n');
fs.writeFileSync(enPath, JSON.stringify(en, null, 2) + '\n');
console.log('Translations updated successfully.');
