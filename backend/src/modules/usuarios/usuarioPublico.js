function criarUsuarioPublico(usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    ...(usuario.correcaoNomeObrigatoria ? { correcaoNomeObrigatoria: true } : {}),
    email: usuario.email,
    papel: usuario.papel,
    ativo: usuario.ativo
  };
}

module.exports = criarUsuarioPublico;

