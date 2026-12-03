import { CONTRACTS } from '@/data/contracts';
import { useGameStore } from '@/state/store';
import { resetGameStore } from '@/test/resetStore';
import { jumpToDebugCampaign, jumpToDebugContract, setDebugCash } from './gameDebug';
import { createDebugMission } from './debugFixtures';

const game = useGameStore.getState;

beforeEach(resetGameStore);

it('define valores exatos em centavos e recusa entradas inválidas', () => {
  expect(setDebugCash(' 1234,07 ')).toBe(true);
  expect(game().player.money).toBe(123407);
  expect(setDebugCash('12.34')).toBe(true);
  expect(game().player.money).toBe(1234);
  for (const invalid of ['', '-1', '1,001', '1.234,56', '1e2', '90071992547409.92']) {
    expect(setDebugCash(invalid)).toBe(false);
    expect(game().player.money).toBe(1234);
  }
  expect(setDebugCash('0')).toBe(true);
  expect(game().player.money).toBe(0);
});

it('prepara cada contrato bloqueado para voo, com missão ativa e equipamento do plano', () => {
  for (const contract of CONTRACTS) {
    jumpToDebugContract(contract.id, 'SURVEY_FLIGHT', false);
    const { contracts, inventory, mission, session } = game();
    expect(session.screen).toBe('SURVEY_FLIGHT');
    expect(session.payload).toEqual({ missionId: mission.active?.id });
    expect(mission.active).toMatchObject({
      contractId: contract.id,
      status: 'IN_FLIGHT',
      shots: [],
      plan: { params: { aircraftId: contract.referencePlan.aircraftId } },
    });
    expect(mission.active?.lidar).toBeUndefined();
    expect(inventory.vehicles).toContain(contract.minVehicle);
    expect(contracts[contract.id]?.status).toBe('AVAILABLE');
  }
});

it('conclui pré-requisitos e registro do contrato sem duplicar recompensas ou descartar missões de outros contratos', () => {
  const pending = [createDebugMission('C00', true), createDebugMission('R11', true)];
  useGameStore.setState({ mission: { active: null, pending } });

  jumpToDebugContract('C05', 'COMPLETE', true);
  expect(game().stats.contractsCompleted).toBe(3);
  expect(game().contracts.C00?.status).toBe('COMPLETED');
  expect(game().contracts.C01?.status).toBe('COMPLETED');
  expect(game().contracts.C05?.status).toBe('COMPLETED');
  expect(game().contracts.C03?.status).toBe('LOCKED');
  expect(game().mission.pending).toEqual([pending[1]]);
  expect(game().museum.sectors.C05).toBeDefined();
  expect(game().player.money).toBe(500000);

  const player = game().player;
  jumpToDebugContract('C00', 'FIELD_SETUP', false);
  expect(game().mission.active?.isReplay).toBe(true);
  jumpToDebugContract('C05', 'COMPLETE', true);
  expect(game().player).toEqual(player);
  expect(game().stats.contractsCompleted).toBe(3);
});

it('avança para o final ou para todos os contratos concluídos e permite rever a introdução', () => {
  jumpToDebugCampaign('FINALE');
  expect(game().stats.contractsCompleted).toBe(7);
  expect(game().flags.finaleSeen).toBe(false);
  expect(game().contracts.R11?.completions).toBe(0);
  jumpToDebugCampaign('ALL_CONTRACTS');
  expect(game().stats.contractsCompleted).toBe(CONTRACTS.length);
  expect(game().flags.finaleSeen).toBe(true);
  expect(Object.keys(game().museum.sectors)).toHaveLength(CONTRACTS.length);
  jumpToDebugCampaign('INTRO');
  expect(game().flags.introSeen).toBe(false);
  expect(game().stats.contractsCompleted).toBe(CONTRACTS.length);
});
