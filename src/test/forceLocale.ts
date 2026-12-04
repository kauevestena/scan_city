// Os testes assumem pt-BR; o jsdom anuncia "en-US", então fixamos o navegador antes de qualquer
// módulo do jogo ser carregado (este arquivo é o primeiro de `setupFiles`).
Object.defineProperty(window.navigator, 'language', { value: 'pt-BR', configurable: true });
Object.defineProperty(window.navigator, 'languages', { value: ['pt-BR'], configurable: true });
