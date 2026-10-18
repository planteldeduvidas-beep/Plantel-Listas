# Aviso de Caps Lock nos campos de senha

- Implementado no CampoSenha compartilhado: login, cadastro, recuperação,
  troca/validação de senha e administração. Mesma interface no site e na PWA.
- Usa getModifierState("CapsLock") em keydown e keyup. Não infere estado por
  letra maiúscula, sistema operacional, largura de tela ou conteúdo da senha.
- Código físico ausente/Unidentified, composição IME e API indisponível não
  mostram aviso. Teclado físico em tablet não é excluído por tamanho de tela.
- Ao sair do campo ou da janela, limpa o aviso até a próxima informação do
  teclado. Não bloqueia digitação nem muda regras de autenticação.
- Mensagem discreta, status acessível e aria-describedby preservado.

## Validação em 18/10/2026

- Testes automatizados: ligado/desligado, Shift, código físico, virtual/IME,
  ausência/falha da API e renderização inicial/atributos do campo.
- Chrome em Windows disponível: interface real, eventos Caps Lock simulados
  via KeyboardEvent; ligar/desligar, Shift, blur e descrição acessível.
  Eventos simulados não comprovam o estado físico do teclado do sistema.
- Testes PWA e build executados. Sem teste de instalação nesta alteração.
- macOS, Linux, Safari, Firefox e Edge não estavam disponíveis para execução.
  Não foram simulados por troca de User-Agent nem considerados testados.
- Documentação MDN: getModifierState tem suporte amplo, mas sinaliza limitações
  específicas de CapsLock no Firefox/Linux. Onde não houver informação confiável,
  o aviso pode não aparecer; o campo segue funcionando. Não há garantia universal.

Referência: https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/getModifierState
