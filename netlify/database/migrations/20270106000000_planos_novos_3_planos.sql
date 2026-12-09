-- Novos planos: Autônomo (R$ 397 / 597), Pequena e Média Empresa (R$ 497 / 697) e Grande Empresa & Agência (R$ 997).
-- Atualiza só a tabela de preços da Matriz e libera o novo módulo "trafego" para quem já está no plano Agência.
-- Não altera nenhum outro cliente, chave ou integração.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Setting" SET "value" = '{"essencial":{"monthly":397,"yearly":3970,"monthlyKeys":597,"yearlyKeys":5970},"negocio":{"monthly":497,"yearly":4970,"monthlyKeys":697,"yearlyKeys":6970},"empresa":{"monthly":497,"yearly":4970,"monthlyKeys":697,"yearlyKeys":6970},"agencia":{"monthly":997,"yearly":9970,"monthlyKeys":0,"yearlyKeys":0}}', "updatedAt" = now()
  WHERE "key" = 'PLANS_PRICES';
  UPDATE "Organization" SET "modules" = "modules" || '["trafego"]'::jsonb
  WHERE "planTier" = 'agencia' AND jsonb_typeof("modules") = 'array' AND NOT ("modules" ? 'trafego');
END $$;
