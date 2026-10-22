-- Contas atuais não são marcadas automaticamente. Somente solicitação do admin.
ALTER TABLE usuarios ADD COLUMN correcao_nome_obrigatoria TINYINT(1) NOT NULL DEFAULT 0;
