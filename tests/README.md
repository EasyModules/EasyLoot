# Caracterização do EasyLoot

Execute na raiz do repositório, com Node e Git disponíveis:

```powershell
node --experimental-vm-modules --test tests/characterization.test.mjs tests/modules.test.mjs tests/identity.test.mjs tests/integrations.test.mjs tests/generators.test.mjs tests/ui.test.mjs tests/signals.test.mjs tests/recognition.test.mjs tests/structured-recognition.test.mjs tests/loot-policy.test.mjs
```

O harness usa Actors e Items sintéticos, doubles de Foundry/Item Piles, relógio fixo e RNG com sementes. Não acessa o mundo instalado nem grava documentos do Foundry. A caracterização síncrona concatena as fontes extraídas para acessar funções internas; `modules.test.mjs` também liga e avalia o grafo ES real, sem concatenação, em outro contexto isolado. A flag habilita essa API experimental do Node e não é necessária no Foundry.

Rodada atual: 74 testes aprovados. Simulação reproduzível: `node tests/simulate-loot-policy.mjs`, com 1.500 sementes por variante e geradores reais em Node/identidade sintética. Validação funcional separada da política etapa 3 passou em 49/49 checks no Foundry; ver `docs/LOOT_CONTEXTO_ETAPA_3.md` para escopo e evidências. O corpus 1.0.4 continua verificando comportamento legado sem a política nova; seus snapshots não foram regenerados.

A referência é o commit `612c71c9fdef0edcab20ba0cb7796845bcbce8c2` da versão 1.0.4. O snapshot registra 10 identidades e 90 cenários de recompensas, inclusive a sequência de sorteios. Os testes conferem o hash da fonte e a reprodução do snapshot diretamente desse commit. Geradores concorrentes de poções/suprimentos são comparados separadamente com a mesma fonte de referência.

Para reconstruir deliberadamente a fixture sintética:

```powershell
node tests/capture-baseline.mjs
```

Esse comando lê o commit fixado, nunca captura a branch atual como novo comportamento esperado. Não regenere fixtures para silenciar regressões. O commit precisa continuar disponível localmente. Não há dependências npm ou instalação de pacotes.

Os testes comprovam comportamento com mocks. Não comprovam compatibilidade com APIs reais, DOM, rede/socket, documentos persistidos, múltiplos clientes ou carregamento no Foundry. Consulte `docs/ETAPA_1_CARACTERIZACAO.md` para fronteiras e validações pendentes.
