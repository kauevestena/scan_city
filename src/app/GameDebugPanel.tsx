import { useId, useState } from 'react';
import { CONTRACTS } from '@/data/contracts';
import { STRINGS } from '@/data/strings';
import { formatBRL } from '@/lib/format';
import { useGameStore } from '@/state/store';
import { Button, cx, FOCUS_RING } from '@/ui';
import {
  CONTRACT_STAGES,
  currentDebugContract,
  jumpToDebugCampaign,
  jumpToDebugContract,
  setDebugCash,
  type CampaignDestination,
  type ContractStage,
} from './gameDebug';

const D = STRINGS.debug;
const CONTROL = cx(
  'min-h-10 min-w-0 rounded-md border border-slate-600 bg-slate-950 px-3 text-slate-100',
  FOCUS_RING,
);

export function GameDebugPanel({ onJump }: { onJump: () => void }) {
  const money = useGameStore((state) => state.player.money);
  const [amount, setAmount] = useState(() => (money / 100).toFixed(2).replace('.', ','));
  const [cashStatus, setCashStatus] = useState<'saved' | 'invalid' | null>(null);
  const [contractId, setContractId] = useState(() => currentDebugContract(useGameStore.getState()));
  const [stage, setStage] = useState<ContractStage>('WORLD_MAP');
  const [completeEarlier, setCompleteEarlier] = useState(false);
  const [milestone, setMilestone] = useState<CampaignDestination>('OFFICE');
  const cashId = useId();
  const contractLabelId = useId();
  const campaignLabelId = useId();

  return (
    <div className="space-y-5" data-testid="game-debug-panel">
      <section aria-label={D.helpTitle} className="space-y-2 rounded-md bg-slate-950 p-4">
        <h3 className="font-semibold text-cyan-300">{D.helpTitle}</h3>
        <ul className="list-disc space-y-1 pl-5 text-slate-300">
          {D.help.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          setCashStatus(setDebugCash(amount) ? 'saved' : 'invalid');
        }}
      >
        <label htmlFor={cashId} className="block font-medium">
          {D.cash}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={cashId}
            className={CONTROL}
            inputMode="decimal"
            value={amount}
            aria-invalid={cashStatus === 'invalid'}
            onChange={(e) => {
              setAmount(e.target.value);
              setCashStatus(null);
            }}
            data-focusable
            data-dialog-initial
          />
          <Button type="submit">{D.applyCash}</Button>
          <span className="text-slate-300">{D.balance(formatBRL(money))}</span>
        </div>
        {cashStatus && (
          <p
            role="status"
            className={cashStatus === 'invalid' ? 'text-rose-300' : 'text-emerald-300'}
          >
            {cashStatus === 'invalid' ? D.invalidCash : D.cashApplied}
          </p>
        )}
      </form>

      <section
        aria-labelledby={contractLabelId}
        className="space-y-3 border-t border-slate-700 pt-4"
      >
        <h3 id={contractLabelId} className="font-semibold text-cyan-300">
          {D.contractSection}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            {D.contract}
            <select
              className={CONTROL}
              value={contractId}
              onChange={(e) => setContractId(e.target.value)}
              data-focusable
            >
              {CONTRACTS.map((contract) => (
                <option key={contract.id} value={contract.id}>
                  {contract.id} · {contract.title}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            {D.stage}
            <select
              className={CONTROL}
              value={stage}
              onChange={(e) => setStage(e.target.value as ContractStage)}
              data-focusable
            >
              {CONTRACT_STAGES.map((value) => (
                <option key={value} value={value}>
                  {D.stages[value]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2">
          <input
            className={FOCUS_RING}
            type="checkbox"
            checked={completeEarlier}
            onChange={(e) => setCompleteEarlier(e.target.checked)}
            data-focusable
          />
          {D.completeEarlier}
        </label>
        <Button
          variant="primary"
          onClick={() => {
            jumpToDebugContract(contractId, stage, completeEarlier);
            onJump();
          }}
        >
          {D.goToStage}
        </Button>
      </section>

      <section
        aria-labelledby={campaignLabelId}
        className="space-y-3 border-t border-slate-700 pt-4"
      >
        <h3 id={campaignLabelId} className="font-semibold text-cyan-300">
          {D.campaignSection}
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1">
            {D.milestone}
            <select
              className={CONTROL}
              value={milestone}
              onChange={(e) => setMilestone(e.target.value as CampaignDestination)}
              data-focusable
            >
              {Object.entries(D.milestones).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Button
            onClick={() => {
              jumpToDebugCampaign(milestone);
              onJump();
            }}
          >
            {D.goToMilestone}
          </Button>
        </div>
      </section>
    </div>
  );
}
