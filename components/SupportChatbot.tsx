'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import styles from './SupportChatbot.module.css';

type Message = {
    id: number;
    from: 'bot' | 'user';
    text: string;
};

type Action = {
    id: string;
    label: string;
    href?: string;
    onClick?: () => void;
};

type ActionId = 'menu' | 'pricing' | 'buy' | 'download' | 'faq' | 'refund' | 'support';

export default function SupportChatbot() {
    const locale = useLocale();
    const pathname = usePathname();
    const tFaq = useTranslations('faq');
    const tPricing = useTranslations('pricing');

    const [isOpen, setIsOpen] = useState(false);
    const [showNudge, setShowNudge] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [actions, setActions] = useState<Action[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [sending, setSending] = useState(false);
    const [formError, setFormError] = useState('');
    const [formData, setFormData] = useState({ name: '', email: '', message: '' });

    const messagesRef = useRef<HTMLDivElement | null>(null);
    const hasShownScrollNudge = useRef(false);
    const actionHandlers = useRef<Partial<Record<ActionId, () => void>>>({});

    // Actions are built before all handlers exist (they reference each other),
    // so menus call through a stable dispatcher instead of closing over each
    // handler identity.
    const dispatch = useCallback((id: ActionId) => {
        actionHandlers.current[id]?.();
    }, []);

    const pushBotMessage = useCallback((text: string) => {
        setMessages((prev) => [...prev, { id: Date.now() + Math.random(), from: 'bot', text }]);
    }, []);

    const pushUserMessage = useCallback((text: string) => {
        setMessages((prev) => [...prev, { id: Date.now() + Math.random(), from: 'user', text }]);
    }, []);

    const copy = useMemo(() => {
        if (locale === 'pt') {
            return {
                launcherLabel: 'Abrir atendimento',
                title: 'Atendimento VRadar',
                subtitle: 'Respostas rápidas sobre compra, conta e FAQ',
                nudgeText: 'Tem alguma dúvida sobre compra, acesso ou instalação? Fale com o suporte em poucos segundos.',
                welcome: 'Olá. Sou o assistente virtual da VRadar. Selecione um tema para continuar.',
                menuPrompt: 'Posso ajudar com os seguintes tópicos:',
                pricingTitle: 'Plano atual: Licença Vitalícia.',
                pricingBody:
                    'Pagamento único de R$ 79, com atualizações gratuitas, suporte prioritário e garantia de 7 dias.',
                buyFlow:
                    'Fluxo de compra: criar conta, concluir pagamento seguro via Stripe e acessar o download na área de membro.',
                downloadHelp:
                    'Se o pagamento já foi aprovado e o download não liberou, acesse sua conta novamente e abra a área de membro. Se o problema continuar, envie uma mensagem para o suporte.',
                refund:
                    'Reembolso: solicitação em até 7 dias após a compra, usando o mesmo e-mail da conta.',
                faqIntro: 'Escolha uma pergunta frequente para ver a resposta oficial:',
                supportIntro:
                    'Preencha os campos abaixo e enviaremos sua mensagem para a equipe de suporte.',
                supportSent:
                    'Mensagem enviada com sucesso. Retornaremos pelo e-mail informado.',
                supportFailed:
                    'Não foi possível enviar no momento. Tente novamente em alguns minutos.',
                requiredFields: 'Preencha nome, e-mail e mensagem.',
                invalidEmail: 'Informe um e-mail válido.',
                actionMenu: 'Menu principal',
                actionFaq: 'Perguntas frequentes',
                actionPricing: 'Plano e preço',
                actionBuy: 'Como comprar',
                actionDownload: 'Já comprei e não consigo baixar',
                actionRefund: 'Política de reembolso',
                actionSupport: 'Falar com suporte',
                actionBuyNow: 'Ir para compra',
                actionLogin: 'Entrar na conta',
                actionBackFaq: 'Voltar ao FAQ',
                namePlaceholder: 'Nome completo',
                emailPlaceholder: 'E-mail',
                messagePlaceholder: 'Descreva sua solicitação',
                send: 'Enviar mensagem',
                sending: 'Enviando...'
            };
        }

        return {
            launcherLabel: 'Open support chat',
            title: 'VRadar Support',
            subtitle: 'Quick answers about purchase, account and FAQ',
            nudgeText: 'Need help with purchase, access or setup? Talk to support in just a few seconds.',
            welcome: 'Hello. I am VRadar virtual assistant. Select a topic to continue.',
            menuPrompt: 'I can help with these topics:',
            pricingTitle: 'Current plan: Lifetime License.',
            pricingBody:
                'One-time payment of $20, with free updates, priority support and a 7-day guarantee.',
            buyFlow:
                'Purchase flow: create account, complete secure Stripe payment and access download in the member area.',
            downloadHelp:
                'If payment was approved and download is still blocked, sign in again and open your member area. If it persists, send a support message.',
            refund:
                'Refund policy: request within 7 days after purchase, using the same account email.',
            faqIntro: 'Select a frequently asked question to see the official answer:',
            supportIntro: 'Fill the fields below and we will forward your message to our support team.',
            supportSent: 'Message sent successfully. We will reply by email.',
            supportFailed: 'Unable to send now. Please try again in a few minutes.',
            requiredFields: 'Please fill name, email and message.',
            invalidEmail: 'Please provide a valid email.',
            actionMenu: 'Main menu',
            actionFaq: 'Frequently asked questions',
            actionPricing: 'Plan and pricing',
            actionBuy: 'How to buy',
            actionDownload: 'I paid but cannot download',
            actionRefund: 'Refund policy',
            actionSupport: 'Contact support',
            actionBuyNow: 'Go to checkout',
            actionLogin: 'Sign in',
            actionBackFaq: 'Back to FAQ',
            namePlaceholder: 'Full name',
            emailPlaceholder: 'Email',
            messagePlaceholder: 'Describe your request',
            send: 'Send message',
            sending: 'Sending...'
        };
    }, [locale]);

    const faqActions = useMemo<Action[]>(() => {
        const keys: Array<'q1' | 'q2' | 'q3' | 'q4' | 'q5'> = ['q1', 'q2', 'q3', 'q4', 'q5'];
        return keys.map((key) => ({
            id: `faq-${key}`,
            label: tFaq(`items.${key}.question`),
            onClick: () => {
                pushUserMessage(tFaq(`items.${key}.question`));
                pushBotMessage(tFaq(`items.${key}.answer`));
                setShowForm(false);
                setActions([
                    { id: 'faq-back', label: copy.actionBackFaq, onClick: () => dispatch('faq') },
                    { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }
                ]);
            }
        }));
    }, [copy.actionBackFaq, copy.actionMenu, tFaq, dispatch, pushBotMessage, pushUserMessage]);

    const showMainMenu = useCallback(() => {
        setShowForm(false);
        pushBotMessage(copy.menuPrompt);
        setActions([
            { id: 'pricing', label: copy.actionPricing, onClick: () => dispatch('pricing') },
            { id: 'buy', label: copy.actionBuy, onClick: () => dispatch('buy') },
            { id: 'download', label: copy.actionDownload, onClick: () => dispatch('download') },
            { id: 'faq', label: copy.actionFaq, onClick: () => dispatch('faq') },
            { id: 'refund', label: copy.actionRefund, onClick: () => dispatch('refund') },
            { id: 'support', label: copy.actionSupport, onClick: () => dispatch('support') }
        ]);
    }, [copy, dispatch, pushBotMessage]);

    const showPricing = useCallback(() => {
        pushUserMessage(copy.actionPricing);
        const features = (tPricing.raw('lifetime.features') as string[]).slice(0, 3).join(' • ');
        pushBotMessage(`${copy.pricingTitle}\n${copy.pricingBody}\n${features}`);
        setShowForm(false);
        setActions([
            { id: 'go-buy', label: copy.actionBuyNow, href: `/${locale}/registro` },
            { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }
        ]);
    }, [copy, dispatch, locale, pushBotMessage, pushUserMessage, tPricing]);

    const showBuyFlow = useCallback(() => {
        pushUserMessage(copy.actionBuy);
        pushBotMessage(copy.buyFlow);
        setShowForm(false);
        setActions([
            { id: 'go-buy', label: copy.actionBuyNow, href: `/${locale}/registro` },
            { id: 'go-login', label: copy.actionLogin, href: `/${locale}/login` },
            { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }
        ]);
    }, [copy, dispatch, locale, pushBotMessage, pushUserMessage]);

    const showDownloadHelp = useCallback(() => {
        pushUserMessage(copy.actionDownload);
        pushBotMessage(copy.downloadHelp);
        setShowForm(false);
        setActions([
            { id: 'go-login', label: copy.actionLogin, href: `/${locale}/login` },
            { id: 'support', label: copy.actionSupport, onClick: () => dispatch('support') },
            { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }
        ]);
    }, [copy, dispatch, locale, pushBotMessage, pushUserMessage]);

    const showRefund = useCallback(() => {
        pushUserMessage(copy.actionRefund);
        pushBotMessage(copy.refund);
        setShowForm(false);
        setActions([
            { id: 'support', label: copy.actionSupport, onClick: () => dispatch('support') },
            { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }
        ]);
    }, [copy, dispatch, pushBotMessage, pushUserMessage]);

    const showFaqMenu = useCallback(() => {
        pushUserMessage(copy.actionFaq);
        pushBotMessage(copy.faqIntro);
        setShowForm(false);
        setActions([...faqActions, { id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }]);
    }, [copy, dispatch, faqActions, pushBotMessage, pushUserMessage]);

    const showSupportForm = useCallback(() => {
        pushUserMessage(copy.actionSupport);
        pushBotMessage(copy.supportIntro);
        setShowForm(true);
        setActions([{ id: 'menu', label: copy.actionMenu, onClick: () => dispatch('menu') }]);
    }, [copy, dispatch, pushBotMessage, pushUserMessage]);

    useEffect(() => {
        actionHandlers.current = {
            menu: showMainMenu,
            pricing: showPricing,
            buy: showBuyFlow,
            download: showDownloadHelp,
            faq: showFaqMenu,
            refund: showRefund,
            support: showSupportForm
        };
    }, [showMainMenu, showPricing, showBuyFlow, showDownloadHelp, showFaqMenu, showRefund, showSupportForm]);

    useEffect(() => {
        if (hasShownScrollNudge.current) {
            return;
        }

        const target = globalThis.document?.getElementById('how-it-works');
        if (!target) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && !hasShownScrollNudge.current) {
                    hasShownScrollNudge.current = true;
                    if (!isOpen) {
                        setShowNudge(true);
                    }
                    observer.disconnect();
                }
            },
            {
                threshold: 0.35
            }
        );

        observer.observe(target);

        return () => {
            observer.disconnect();
        };
    }, [isOpen, pathname]);

    useEffect(() => {
        if (isOpen) {
            setShowNudge(false);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || messages.length > 0) {
            return;
        }

        pushBotMessage(copy.welcome);
        setActions([
            { id: 'pricing', label: copy.actionPricing, onClick: () => dispatch('pricing') },
            { id: 'buy', label: copy.actionBuy, onClick: () => dispatch('buy') },
            { id: 'download', label: copy.actionDownload, onClick: () => dispatch('download') },
            { id: 'faq', label: copy.actionFaq, onClick: () => dispatch('faq') },
            { id: 'refund', label: copy.actionRefund, onClick: () => dispatch('refund') },
            { id: 'support', label: copy.actionSupport, onClick: () => dispatch('support') }
        ]);
    }, [copy, dispatch, isOpen, messages.length, pushBotMessage]);

    useEffect(() => {
        if (messagesRef.current) {
            messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
        }
    }, [messages]);

    async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        setFormError('');

        const name = formData.name.trim();
        const email = formData.email.trim();
        const message = formData.message.trim();

        if (!name || !email || !message) {
            setFormError(copy.requiredFields);
            return;
        }

        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!validEmail.test(email)) {
            setFormError(copy.invalidEmail);
            return;
        }

        setSending(true);

        try {
            const response = await fetch('/api/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    email,
                    message: `[Chatbot] ${message}`
                })
            });

            if (!response.ok) {
                throw new Error('Request failed');
            }

            setFormData({ name: '', email: '', message: '' });
            setShowForm(false);
            pushUserMessage(copy.send);
            pushBotMessage(copy.supportSent);
            setActions([{ id: 'menu', label: copy.actionMenu, onClick: showMainMenu }]);
        } catch {
            setFormError(copy.supportFailed);
        } finally {
            setSending(false);
        }
    }

    if (pathname?.includes('/admin')) {
        return null;
    }

    return (
        <div className={styles.wrapper}>
            {!isOpen && showNudge && (
                <button
                    type="button"
                    className={styles.nudge}
                    onClick={() => {
                        setShowNudge(false);
                        setIsOpen(true);
                    }}
                >
                    {copy.nudgeText}
                </button>
            )}

            {isOpen && (
                <section className={styles.window} aria-label={copy.title}>
                    <header className={styles.header}>
                        <div>
                            <h2 className={styles.headerTitle}>{copy.title}</h2>
                            <p className={styles.headerSubtitle}>{copy.subtitle}</p>
                        </div>
                        <button
                            type="button"
                            className={styles.headerClose}
                            onClick={() => setIsOpen(false)}
                            aria-label={locale === 'pt' ? 'Fechar atendimento' : 'Close support chat'}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    </header>

                    <div className={styles.messages} ref={messagesRef}>
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={message.from === 'bot' ? styles.messageBot : styles.messageUser}
                            >
                                {message.text}
                            </div>
                        ))}
                    </div>

                    {showForm && (
                        <form className={styles.form} onSubmit={handleSubmit}>
                            <input
                                className={styles.input}
                                type="text"
                                value={formData.name}
                                onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))}
                                placeholder={copy.namePlaceholder}
                                maxLength={255}
                                required
                            />
                            <input
                                className={styles.input}
                                type="email"
                                value={formData.email}
                                onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))}
                                placeholder={copy.emailPlaceholder}
                                maxLength={255}
                                required
                            />
                            <textarea
                                className={styles.textarea}
                                value={formData.message}
                                onChange={(event) => setFormData((prev) => ({ ...prev, message: event.target.value }))}
                                placeholder={copy.messagePlaceholder}
                                maxLength={5000}
                                required
                            />
                            {formError && <p className={styles.error}>{formError}</p>}
                            <button type="submit" className={styles.submitButton} disabled={sending}>
                                {sending ? copy.sending : copy.send}
                            </button>
                        </form>
                    )}

                    <div className={styles.actions}>
                        {actions.map((action) => {
                            if (action.href) {
                                return (
                                    <Link key={action.id} href={action.href} className={styles.actionLink}>
                                        {action.label}
                                    </Link>
                                );
                            }

                            return (
                                <button
                                    key={action.id}
                                    type="button"
                                    className={styles.actionButton}
                                    onClick={action.onClick}
                                >
                                    {action.label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            <button
                type="button"
                className={styles.toggleButton}
                onClick={() => setIsOpen((value) => !value)}
                aria-label={copy.launcherLabel}
            >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
            </button>
        </div>
    );
}
