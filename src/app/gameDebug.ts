import { CONTRACTS, findContract } from '@/data/contracts';
import { sectorIncomePerMin } from '@/domain/museum';
import { addXp, applyReputation } from '@/domain/progression';
import { runEnterHooks, runExitHooks } from '@/state/machine';
import { flushSave, useGameStore } from '@/state/store';
import type { GameData, ScreenPayload } from '@/state/types';
import type { Contract, ScreenId } from '@/types';
import { WORLD_MAP } from '@/world/overworld/tiles';
import { createDebugMission, DEBUG_CONTRACT_ID, prepareContractState } from './debugFixtures';

export const CONTRACT_STAGES = [
  'WORLD_MAP',
  'FIELD_SETUP',
  'SURVEY_FLIGHT',
  'PROCESSING_RESULTS',
  'REPORT',
  'COMPLETE',
] as const;
export type ContractStage = (typeof CONTRACT_STAGES)[number];

export type CampaignDestination =
  | 'INTRO'
  | 'OFFICE'
  | 'HOLO_TABLE_VIEW'
  | 'INFOGRAPHIC_LAB'
  | 'FINALE'
  | 'AFTER_FINALE'
  | 'ALL_CONTRACTS';

export function currentDebugContract(state: GameData): string {
  const { payload } = state.session;
  if (payload && 'contractId' in payload && findContract(payload.contractId)) {
    return payload.contractId;
  }
  if (payload && 'missionId' in payload) {
    const pending = state.mission.pending.find((mission) => mission.id === payload.missionId);
    if (pending) return pending.contractId;
  }
  if (payload && 'focusSectorId' in payload && payload.focusSectorId) return payload.focusSectorId;
  return state.mission.active?.contractId ?? DEBUG_CONTRACT_ID;
}

export function setDebugCash(value: string): boolean {
  const amount = value.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount)) return false;
  const [whole, fraction = ''] = amount.split(/[.,]/);
  const cents = Number(whole + fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return false;

  useGameStore.setState((state) => ({ player: { ...state.player, money: cents } }));
  flushSave();
  return true;
}

/** Avança o estado da campanha sem simular pagamentos ou fabricar estatísticas de voo. */
function completeContracts(targets: readonly Contract[]): void {
  const state = useGameStore.getState();
  const contracts = { ...state.contracts };
  const sectors = { ...state.museum.sectors };
  const souvenirs = new Set(state.souvenirs);
  const discoveredRifts = new Set(state.world.discoveredRifts);
  const now = Date.now();
  let xp = 0;
  let reputation = 0;
  let completions = 0;
  for (const contract of targets) {
    const progress = contracts[contract.id];
    const alreadyCompleted = progress?.status === 'COMPLETED' || (progress?.completions ?? 0) > 0;
    const qualityScore = alreadyCompleted ? (progress?.bestScore ?? 0) : 0.8;
    contracts[contract.id] = {
      ...progress,
      status: 'COMPLETED',
      completions: Math.max(1, progress?.completions ?? 0),
      bestScore: qualityScore,
    };
    sectors[contract.id] ??= {
      contractId: contract.id,
      qualityScore,
      mappedAt: now,
      incomePerMinBRL: sectorIncomePerMin(contract.museum.incomePerMinBRL, qualityScore),
      className: progress?.bestClass ?? '',
    };
    souvenirs.add(contract.souvenirId);
    if (contract.dimension === 'RIFT') discoveredRifts.add(contract.id);
    if (!alreadyCompleted) {
      xp += contract.xp;
      reputation += contract.reputationReward;
      completions++;
    }
  }
  const { xp: nextXp, level, skillPoints } = addXp(state.player, xp);
  const completed = new Set(targets.map((contract) => contract.id));
  useGameStore.setState({
    contracts,
    museum: { ...state.museum, sectors },
    souvenirs: [...souvenirs],
    world: { ...state.world, discoveredRifts: [...discoveredRifts] },
    stats: { ...state.stats, contractsCompleted: state.stats.contractsCompleted + completions },
    mission: {
      ...state.mission,
      pending: state.mission.pending.filter((mission) => !completed.has(mission.contractId)),
    },
    player: {
      ...state.player,
      xp: nextXp,
      level,
      skillPoints,
      reputation: applyReputation(state.player.reputation, reputation),
    },
  });
  useGameStore.getState().refreshUnlocks({ silent: true });
}

/** Atalho de depuração para destinos que a máquina de jogo normal não liga diretamente. */
function openScreen(
  to: ScreenId,
  payload?: ScreenPayload,
  active: GameData['mission']['active'] = null,
) {
  const from = useGameStore.getState().session.screen;
  runExitHooks(from);
  useGameStore.setState((state) => ({
    session: {
      ...state.session,
      screen: to,
      payload,
      activeModal: null,
      debugScreenRevision: (state.session.debugScreenRevision ?? 0) + 1,
    },
    mission: { ...state.mission, active },
  }));
  runEnterHooks(to, payload);
  flushSave();
}

export function jumpToDebugContract(
  contractId: string,
  stage: ContractStage,
  completeEarlier: boolean,
): void {
  const contract = findContract(contractId);
  if (!contract) return;
  const index = CONTRACTS.indexOf(contract);
  if (completeEarlier || stage === 'COMPLETE') {
    const first = completeEarlier ? 0 : index;
    const last = stage === 'COMPLETE' ? index + 1 : index;
    completeContracts(CONTRACTS.slice(first, last));
  }

  prepareContractState(useGameStore, contractId);
  const state = useGameStore.getState();
  const vehicle = contract.minVehicle;
  if (!state.inventory.vehicles.includes(vehicle)) {
    useGameStore.setState({
      inventory: { ...state.inventory, vehicles: [...state.inventory.vehicles, vehicle] },
    });
  }
  if (contract.dimension === 'RIFT') state.discoverRift(contractId);
  state.setFlags({ introSeen: true });

  if (stage === 'WORLD_MAP' || stage === 'COMPLETE') {
    const marker = WORLD_MAP.markers.find(({ char }) => char === contract.overworldMarker);
    useGameStore.setState((s) => ({
      world: {
        ...s.world,
        dimensionTab: contract.dimension,
        vehicleMode: vehicle,
        avatar: marker
          ? { ...s.world.avatar, x: marker.x + 0.5, y: marker.y + 0.5 }
          : s.world.avatar,
      },
    }));
    openScreen('WORLD_MAP');
    return;
  }

  const withData = stage === 'PROCESSING_RESULTS' || stage === 'REPORT';
  const mission = createDebugMission(contractId, withData);
  // Evita IDs iguais aos de fixtures do F9 que ainda estejam na fila de um save antigo.
  mission.id = `game-${mission.id}-${mission.createdAt}`;
  mission.isReplay = (useGameStore.getState().contracts[contractId]?.completions ?? 0) > 0;
  if (withData) {
    openScreen(
      'PROCESSING_RESULTS',
      {
        missionId: mission.id,
        inField: false,
        skipPipeline: stage === 'REPORT',
      },
      mission,
    );
  } else {
    if (stage === 'SURVEY_FLIGHT') mission.status = 'IN_FLIGHT';
    openScreen(stage, { missionId: mission.id }, mission);
  }
}

export function jumpToDebugCampaign(destination: CampaignDestination): void {
  const state = useGameStore.getState();
  state.setFlags({ introSeen: destination !== 'INTRO' });
  if (destination === 'INTRO') state.setFlags({ tutorialStep: 0 });
  if (destination === 'HOLO_TABLE_VIEW' || destination === 'INFOGRAPHIC_LAB') {
    openScreen(destination);
    return;
  }
  if (
    destination === 'FINALE' ||
    destination === 'AFTER_FINALE' ||
    destination === 'ALL_CONTRACTS'
  ) {
    completeContracts(
      destination === 'ALL_CONTRACTS' ? CONTRACTS : CONTRACTS.filter((c) => c.dimension === 'REAL'),
    );
    if (destination === 'FINALE') state.setFlags({ finaleSeen: false });
    else state.completeFinale();
  }
  openScreen('OFFICE');
}
