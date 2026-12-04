// Ouvre Vela et lui envoie une demande, depuis n'importe quel bouton de l'outil (« Remplir avec Vela », recherche globale).
export const askVela = (text: string) => window.dispatchEvent(new CustomEvent('vela-open', { detail: text }));
