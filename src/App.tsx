import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  evaluateLearnStepCondition,
  findVariacForTargetV1,
} from './core/circuit/learn';
import { getObserveSteps } from './core/circuit/observe';
import {
  getAllLearnSteps,
  getStage,
  getStageCameraPresets,
  getStageIndexById,
} from './core/circuit/stages';
import {
  ASSET_MANIFEST,
  getExperimentAssets,
} from './core/experiments/assets';
import { getExperiment } from './core/experiments/registry';
import {
  evaluateExperimentPhysics,
  getSupplySwitchId,
  isSupplySwitchOn,
} from './core/physics/evaluate';
import { getPhysicsModel } from './core/physics/registry';
import { MAX_OBSERVATION_ROWS } from './core/physics/report';
import { BenchScene } from './scenes/BenchScene';
import { BenchScene2D } from './scenes/BenchScene2D';
import { useControlsStore } from './stores/controlsStore';
import { enterLabMode } from './stores/modeActions';
import {
  getBaseUrl,
  parsePathRoute,
  syncBrowserHistory,
} from './stores/navigation';
import { useSessionStore } from './stores/sessionStore';
import { useWiringStore } from './stores/wiringStore';
import { DiagramPanel } from './ui/DiagramPanel';
import { ExperimentPicker } from './ui/ExperimentPicker';
import { LearnPlayer } from './ui/LearnPlayer';
import { Modal } from './ui/Modal';
import { ModeSelect } from './ui/ModeSelect';
import { ObservePlayer } from './ui/ObservePlayer';
import { ExperimentPdfActions } from './ui/PdfActions';
import { PdfPanel } from './ui/PdfPanel';
import { ResultModal } from './ui/ResultModal';
import { RightSidebar } from './ui/RightSidebar';
import { SolutionBanner } from './ui/SolutionBanner';
import { ThemeToggleButton } from './ui/ThemeToggleButton';
import { ToastBanner } from './ui/ToastBanner';
import {
  ScrollTrouble2DHint,
  WorkbenchModeToggle,
} from './ui/WorkbenchModeToggle';

const STICKY_EVENT_IDS = new Set([
  'mcb-trip',
  'power-on-non-zero',
  'wiring-blocked',
]);

export function App() {
  const [confirmAction, setConfirmAction] = useState<
    'back' | 'reset' | 'exit-learn' | 'exit-observe' | null
  >(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const screen = useSessionStore((s) => s.screen);
  const experimentId = useSessionStore((s) => s.experimentId);
  const mode = useSessionStore((s) => s.mode);
  const sessionSeed = useSessionStore((s) => s.sessionSeed);
  const currentStageIndex = useSessionStore((s) => s.currentStageIndex);
  const completedStages = useSessionStore((s) => s.completedStages);
  const observationRows = useSessionStore((s) => s.observationRows);
  const cameraPreset = useSessionStore((s) => s.cameraPreset);
  const workbenchMode = useSessionStore((s) => s.workbenchMode);
  const showTerminalLabels = useSessionStore((s) => s.showTerminalLabels);
  const sidebarOpen = useSessionStore((s) => s.sidebarOpen);
  const showNumericReadouts = useSessionStore((s) => s.showNumericReadouts);
  const diagramPanelOpen = useSessionStore((s) => s.diagramPanelOpen);
  const pdfPreviewAsset = useSessionStore((s) => s.pdfPreviewAsset);
  const validationResult = useSessionStore((s) => s.validationResult);

  const learnStepIndex = useSessionStore((s) => s.learnStepIndex);
  const learnNoLoadAck = useSessionStore((s) => s.learnNoLoadAck);
  const learnFinished = useSessionStore((s) => s.learnFinished);
  const observeStepIndex = useSessionStore((s) => s.observeStepIndex);
  const pendingDualReading = useSessionStore((s) => s.pendingDualReading);

  const goToScreen = useSessionStore((s) => s.goToScreen);
  const setCurrentStageIndex = useSessionStore((s) => s.setCurrentStageIndex);
  const switchObserveStage = useSessionStore((s) => s.switchObserveStage);
  const switchSelfStage = useSessionStore((s) => s.switchSelfStage);
  const switchLearnStage = useSessionStore((s) => s.switchLearnStage);
  const continueToNextStage = useSessionStore((s) => s.continueToNextStage);
  const setCameraPreset = useSessionStore((s) => s.setCameraPreset);
  const toggleTerminalLabels = useSessionStore((s) => s.toggleTerminalLabels);
  const toggleSidebar = useSessionStore((s) => s.toggleSidebar);
  const toggleNumericReadouts = useSessionStore((s) => s.toggleNumericReadouts);
  const toggleDiagramPanel = useSessionStore((s) => s.toggleDiagramPanel);
  const closeDiagramPanel = useSessionStore((s) => s.closeDiagramPanel);
  const closePdfPreview = useSessionStore((s) => s.closePdfPreview);
  const submitWiring = useSessionStore((s) => s.submitWiring);
  const openLastResult = useSessionStore((s) => s.openLastResult);
  const setLearnStepIndex = useSessionStore((s) => s.setLearnStepIndex);
  const setObserveStepIndex = useSessionStore((s) => s.setObserveStepIndex);
  const addObservationRow = useSessionStore((s) => s.addObservationRow);
  const ackLearnReading = useSessionStore((s) => s.ackLearnReading);
  const resetLearnAck = useSessionStore((s) => s.resetLearnAck);
  const finishLearn = useSessionStore((s) => s.finishLearn);
  const resetLearnRun = useSessionStore((s) => s.resetLearnRun);
  const pushToast = useSessionStore((s) => s.pushToast);
  const dismissToast = useSessionStore((s) => s.dismissToast);
  const resetLabSession = useSessionStore((s) => s.resetLabSession);

  const wires = useWiringStore((s) => s.wires);
  const selectedTerminal = useWiringStore((s) => s.selectedTerminal);
  const clearSelectedTerminal = useWiringStore((s) => s.clearSelectedTerminal);
  const clearAllWires = useWiringStore((s) => s.clearAllWires);
  const addTutorialWire = useWiringStore((s) => s.addTutorialWire);
  const removeTutorialWirePair = useWiringStore((s) => s.removeTutorialWirePair);
  const removeTutorialWiresFromStep = useWiringStore(
    (s) => s.removeTutorialWiresFromStep,
  );
  const clearAllWiresScripted = useWiringStore((s) => s.clearAllWiresScripted);

  const controlValues = useControlsStore((s) => s.values);
  const gains = useControlsStore((s) => s.gains);
  const focusedControl = useControlsStore((s) => s.focusedControl);
  const setControlValue = useControlsStore((s) => s.setControlValue);
  const clearMcbTrip = useControlsStore((s) => s.clearMcbTrip);
  const tripMcb = useControlsStore((s) => s.tripMcb);
  const setFocusedControl = useControlsStore((s) => s.setFocusedControl);
  const initFromControls = useControlsStore((s) => s.initFromControls);

  const experiment = useMemo(() => getExperiment(experimentId), [experimentId]);
  const currentStage = useMemo(
    () => getStage(experiment, currentStageIndex),
    [experiment, currentStageIndex],
  );
  const stageCameraPresets = useMemo(
    () => getStageCameraPresets(currentStage),
    [currentStage],
  );
  const experimentAssets = useMemo(
    () => getExperimentAssets(ASSET_MANIFEST, experimentId),
    [experimentId],
  );

  const isLearn = mode === 'learn';
  const isObserve = mode === 'observe';
  const isSelf = mode === 'self';
  const learnSteps = useMemo(() => getAllLearnSteps(experiment), [experiment]);
  const currentLearnStep = learnSteps[learnStepIndex] ?? learnSteps[0];
  const observeSteps = useMemo(
    () => getObserveSteps(experiment.id, currentStage),
    [experiment.id, currentStage],
  );
  const clampedObserveIndex = Math.min(
    observeStepIndex,
    Math.max(0, observeSteps.length - 1),
  );
  const currentObserveStep = observeSteps[clampedObserveIndex] ?? observeSteps[0];

  useEffect(() => {
    initFromControls(currentStage.controls, sessionSeed);
  }, [currentStage, sessionSeed, initFromControls]);

  const evaluation = useMemo(
    () =>
      evaluateExperimentPhysics(experiment, wires, controlValues, gains, {
        stageIndex: currentStageIndex,
        seed: sessionSeed,
      }),
    [experiment, wires, controlValues, gains, currentStageIndex, sessionSeed],
  );

  const learnConditionStatus = useMemo(() => {
    if (!isLearn || !currentLearnStep) {
      return { hasCondition: false, met: true, canAcknowledge: false, hint: '' };
    }
    return evaluateLearnStepCondition(
      currentLearnStep,
      controlValues,
      evaluation.output,
      learnNoLoadAck,
    );
  }, [isLearn, currentLearnStep, controlValues, evaluation.output, learnNoLoadAck]);

  const observeDualSpec = currentStage.twoReadingCapture;
  const observeDualSig = observeDualSpec
    ? observeDualSpec.invalidationControlIds
        .map((id) => String(controlValues[id] ?? ''))
        .join('|')
    : '';
  const observeDualReady =
    !observeDualSpec ||
    Boolean(
      pendingDualReading &&
        pendingDualReading.signature === observeDualSig &&
        pendingDualReading.first &&
        pendingDualReading.second,
    );
  const observeCanAddRow =
    isObserve &&
    isSupplySwitchOn(controlValues) &&
    evaluation.connectionState.energised &&
    observeDualReady &&
    observationRows.length < MAX_OBSERVATION_ROWS;

  const observeReadyStatus = useMemo(() => {
    if (!isObserve || !currentObserveStep) {
      return { ready: false, statusText: '', recorded: false };
    }
    return currentObserveStep.evaluateReady({
      controls: controlValues,
      output: evaluation.output,
      energised: evaluation.connectionState.energised,
      dualReady: observeDualReady,
      rows: observationRows,
      params: currentStage.physicsParams,
    });
  }, [
    isObserve,
    currentObserveStep,
    controlValues,
    evaluation.output,
    evaluation.connectionState.energised,
    observeDualReady,
    observationRows,
    currentStage.physicsParams,
  ]);

  // Scripted Learn-mode step controller: automatic stage switch + camera preset + staggered wire animation
  const wireTimersRef = useRef<number[]>([]);
  const clearWireTimers = useCallback(() => {
    for (const t of wireTimersRef.current) {
      window.clearTimeout(t);
    }
    wireTimersRef.current = [];
  }, []);

  useEffect(() => {
    if (screen !== 'lab' || !isLearn || !currentLearnStep) return;

    const targetStageIdx = getStageIndexById(experiment, currentLearnStep.stageId);
    const activeSwId = getSupplySwitchId(useControlsStore.getState().values);
    if (targetStageIdx !== currentStageIndex) {
      if (useControlsStore.getState().supplyOn) {
        setControlValue(activeSwId, false);
      }
      clearAllWiresScripted();
      setCurrentStageIndex(targetStageIdx);
    }

    setCameraPreset(currentLearnStep.camera);

    const targetStage = getStage(experiment, targetStageIdx);
    let learnModel: ReturnType<typeof getPhysicsModel> | null = null;
    try {
      learnModel = getPhysicsModel(targetStage.physicsModel);
    } catch {
      learnModel = null;
    }
    const resolved = learnModel?.resolveLearnStep?.(
      currentLearnStep.id,
      sessionSeed,
    );

    if (resolved?.identifiedPairs) {
      useSessionStore.getState().setIdentifiedPairs(resolved.identifiedPairs);
    }
    if (resolved?.identifiedPhases) {
      useSessionStore.getState().setIdentifiedPhases(resolved.identifiedPhases);
    }
    if (resolved?.probeTerminals) {
      setControlValue('probe.a', resolved.probeTerminals[0]);
      setControlValue('probe.b', resolved.probeTerminals[1]);
    }

    clearWireTimers();
    const disconnectPairs =
      resolved?.disconnectTerminals ?? currentLearnStep.disconnectTerminals ?? [];
    if (disconnectPairs.length > 0) {
      if (useControlsStore.getState().supplyOn) {
        setControlValue(activeSwId, false);
      }
      for (const [a, b] of disconnectPairs) {
        removeTutorialWirePair(a, b);
      }
    }
    const pairs =
      resolved?.connectTerminals ?? currentLearnStep.connectTerminals ?? [];
    if (pairs.length > 0) {
      if (useControlsStore.getState().supplyOn) {
        setControlValue(activeSwId, false);
      }
      pairs.forEach(([a, b], idx) => {
        const timer = window.setTimeout(() => {
          addTutorialWire(a, b, learnStepIndex);
        }, idx * 240);
        wireTimersRef.current.push(timer);
      });
    }

    return () => {
      clearWireTimers();
    };
  }, [
    screen,
    isLearn,
    learnStepIndex,
    currentLearnStep,
    experiment,
    currentStageIndex,
    setCurrentStageIndex,
    setCameraPreset,
    setControlValue,
    addTutorialWire,
    removeTutorialWirePair,
    clearAllWiresScripted,
    clearWireTimers,
  ]);

  const firstConditionIdx = useMemo(() => {
    const idx = learnSteps.findIndex((s) => Boolean(s.completionCondition));
    return idx >= 0 ? idx : learnSteps.length;
  }, [learnSteps]);

  const flushLearnStepWires = useCallback(
    (upToIndex: number, stageId: string | undefined) => {
      for (let i = 0; i <= upToIndex && i < learnSteps.length; i++) {
        const st = learnSteps[i];
        if (stageId && st.stageId !== stageId) continue;
        const stStageIdx = st.stageId
          ? getStageIndexById(experiment, st.stageId)
          : currentStageIndex;
        const stStage = getStage(experiment, stStageIdx);
        let stModel: ReturnType<typeof getPhysicsModel> | null = null;
        try {
          stModel = getPhysicsModel(stStage.physicsModel);
        } catch {
          stModel = null;
        }
        const resolved = stModel?.resolveLearnStep?.(st.id, sessionSeed);
        if (resolved?.identifiedPairs) {
          useSessionStore.getState().setIdentifiedPairs(resolved.identifiedPairs);
        }
        if (resolved?.identifiedPhases) {
          useSessionStore.getState().setIdentifiedPhases(resolved.identifiedPhases);
        }
        for (const [a, b] of resolved?.disconnectTerminals ?? st.disconnectTerminals ?? []) {
          removeTutorialWirePair(a, b);
        }
        for (const [a, b] of resolved?.connectTerminals ?? st.connectTerminals ?? []) {
          addTutorialWire(a, b, i);
        }
      }
    },
    [
      experiment,
      currentStageIndex,
      sessionSeed,
      learnSteps,
      addTutorialWire,
      removeTutorialWirePair,
    ],
  );

  const handleLearnBack = useCallback(() => {
    if (learnStepIndex <= 0) return;
    clearWireTimers();
    const prevIdx = learnStepIndex - 1;
    const prevStep = learnSteps[prevIdx];
    let curModel: ReturnType<typeof getPhysicsModel> | null = null;
    try {
      curModel = getPhysicsModel(currentStage.physicsModel);
    } catch {
      curModel = null;
    }
    const resolvedCur = currentLearnStep
      ? curModel?.resolveLearnStep?.(currentLearnStep.id, sessionSeed)
      : null;
    const leavingWireStep =
      Boolean((resolvedCur?.connectTerminals ?? currentLearnStep?.connectTerminals)?.length) ||
      Boolean((resolvedCur?.disconnectTerminals ?? currentLearnStep?.disconnectTerminals)?.length);
    const crossingPastCondition =
      learnStepIndex >= firstConditionIdx && prevIdx < firstConditionIdx;
    const crossingStage =
      prevStep?.stageId && currentLearnStep?.stageId && prevStep.stageId !== currentLearnStep.stageId;

    if (leavingWireStep || crossingPastCondition || crossingStage) {
      setControlValue(getSupplySwitchId(useControlsStore.getState().values), false);
      for (const ctrl of currentStage.controls) {
        if (ctrl.kind === 'knob' || ctrl.kind === 'steps' || ctrl.kind === 'switch') {
          setControlValue(ctrl.id, ctrl.defaultValue);
        }
      }
      clearMcbTrip();
      resetLearnAck();
      if (crossingStage || currentLearnStep?.disconnectTerminals?.length) {
        clearAllWiresScripted();
        const targetStageId = prevStep?.stageId ?? currentLearnStep?.stageId;
        if (crossingStage) {
          const prevStageIdx = getStageIndexById(experiment, prevStep.stageId);
          setCurrentStageIndex(prevStageIdx);
        }
        flushLearnStepWires(prevIdx, targetStageId);
      } else {
        removeTutorialWiresFromStep(prevIdx + 1);
      }
    } else if (currentLearnStep?.completionCondition?.kind === 'no-load-ack') {
      resetLearnAck();
    }

    setLearnStepIndex(prevIdx);
  }, [
    learnStepIndex,
    learnSteps,
    currentLearnStep,
    currentStage.controls,
    firstConditionIdx,
    experiment,
    clearWireTimers,
    setControlValue,
    clearMcbTrip,
    resetLearnAck,
    clearAllWiresScripted,
    removeTutorialWiresFromStep,
    setCurrentStageIndex,
    flushLearnStepWires,
    setLearnStepIndex,
  ]);

  const applyLearnStepControls = useCallback(() => {
    const cond = currentLearnStep?.completionCondition;
    if (!cond) return;

    clearWireTimers();
    flushLearnStepWires(learnStepIndex, currentLearnStep?.stageId);
    let curModel: ReturnType<typeof getPhysicsModel> | null = null;
    try {
      curModel = getPhysicsModel(currentStage.physicsModel);
    } catch {
      curModel = null;
    }
    const resolved = curModel?.resolveLearnStep?.(
      currentLearnStep.id,
      sessionSeed,
    );
    if (resolved?.probeTerminals) {
      setControlValue('probe.a', resolved.probeTerminals[0]);
      setControlValue('probe.b', resolved.probeTerminals[1]);
    }
    const currentWires = useWiringStore.getState().wires;
    const loadId = 'loadControlId' in cond ? (cond.loadControlId ?? 'ld.lamps') : 'ld.lamps';
    const meterId = cond.meterId ?? 'vp';
    const controlId = 'controlId' in cond ? (cond.controlId ?? 'va.knob') : 'va.knob';
    const hasLoadCtrl = currentStage.controls.some((c) => c.id === loadId);
    const targetLamps =
      cond.kind === 'loaded-v1-target'
        ? Math.max(Number(useControlsStore.getState().values[loadId] ?? 0), cond.minLamps)
        : 0;
    const targetKnob = findVariacForTargetV1(
      experiment,
      currentWires,
      cond.targetV,
      targetLamps,
      gains,
      {
        stageIndex: currentStageIndex,
        seed: sessionSeed,
        knobControlId: controlId,
        loadControlId: loadId,
        meterId,
        baseControls: useControlsStore.getState().values,
      },
    );

    const swId = getSupplySwitchId(useControlsStore.getState().values);
    if (hasLoadCtrl) {
      setControlValue(loadId, targetLamps);
    }
    setControlValue(swId, true);
    setControlValue(controlId, targetKnob);
    if (cond.kind === 'no-load-ack') {
      ackLearnReading();
    }
  }, [
    currentLearnStep,
    learnStepIndex,
    experiment,
    currentStage,
    currentStageIndex,
    sessionSeed,
    gains,
    clearWireTimers,
    flushLearnStepWires,
    setControlValue,
    ackLearnReading,
  ]);

  const handleLearnNext = useCallback(() => {
    if (learnStepIndex >= learnSteps.length - 1) return;
    if (learnConditionStatus.hasCondition && !learnConditionStatus.met) return;
    clearWireTimers();
    const swId = getSupplySwitchId(useControlsStore.getState().values);
    if ((currentLearnStep?.connectTerminals?.length ?? 0) > 0) {
      setControlValue(swId, false);
    }
    flushLearnStepWires(learnStepIndex, currentLearnStep?.stageId);
    setLearnStepIndex(learnStepIndex + 1);
  }, [
    learnStepIndex,
    learnSteps.length,
    learnConditionStatus,
    currentLearnStep,
    clearWireTimers,
    setControlValue,
    flushLearnStepWires,
    setLearnStepIndex,
  ]);

  const handleLearnSkip = useCallback(() => {
    if (learnStepIndex >= learnSteps.length - 1) return;
    clearWireTimers();

    const swId = getSupplySwitchId(useControlsStore.getState().values);
    if ((currentLearnStep?.connectTerminals?.length ?? 0) > 0) {
      setControlValue(swId, false);
    }
    flushLearnStepWires(learnStepIndex, currentLearnStep?.stageId);

    if (currentLearnStep?.completionCondition) {
      applyLearnStepControls();
    }

    setLearnStepIndex(learnStepIndex + 1);
  }, [
    learnStepIndex,
    learnSteps.length,
    currentLearnStep,
    clearWireTimers,
    setControlValue,
    flushLearnStepWires,
    applyLearnStepControls,
    setLearnStepIndex,
  ]);

  const prevEventIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (screen !== 'lab') return;
    const { mcbTripped, events } = evaluation.output;
    if (mcbTripped) {
      tripMcb();
    }

    const currentIds = new Set(events.map((e) => e.id));

    for (const ev of events) {
      if (!prevEventIdsRef.current.has(ev.id)) {
        pushToast(ev);
      }
    }

    for (const oldId of prevEventIdsRef.current) {
      if (!currentIds.has(oldId) && !STICKY_EVENT_IDS.has(oldId)) {
        dismissToast(oldId);
      }
    }

    prevEventIdsRef.current = currentIds;
  }, [screen, evaluation.output, tripMcb, pushToast, dismissToast]);

  const supplyOn = isSupplySwitchOn(controlValues);
  useEffect(() => {
    if (supplyOn && !evaluation.output.mcbTripped) {
      dismissToast('mcb-trip');
    }
  }, [supplyOn, evaluation.output.mcbTripped, dismissToast]);

  useEffect(() => {
    if (screen !== 'lab') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (confirmAction !== null) return;
        if (pdfPreviewAsset !== null) {
          closePdfPreview();
          return;
        }
        if (diagramPanelOpen) {
          closeDiagramPanel();
          return;
        }
        if (isLearn) {
          setConfirmAction('exit-learn');
        } else {
          clearSelectedTerminal();
          setFocusedControl(null);
        }
      } else if (
        (e.key === 'd' || e.key === 'D') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        confirmAction === null &&
        experimentAssets.diagrams.length > 0
      ) {
        toggleDiagramPanel();
      } else if (
        isLearn &&
        !learnFinished &&
        !focusedControl?.endsWith('.knob') &&
        confirmAction === null &&
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        handleLearnNext();
      } else if (
        isLearn &&
        !learnFinished &&
        !focusedControl?.endsWith('.knob') &&
        confirmAction === null &&
        e.key === 'ArrowLeft'
      ) {
        e.preventDefault();
        handleLearnBack();
      } else if (
        (e.key === 'l' || e.key === 'L') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        toggleTerminalLabels();
      } else if (
        (e.key === 's' || e.key === 'S') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    isLearn,
    isSelf,
    isObserve,
    learnFinished,
    focusedControl,
    confirmAction,
    diagramPanelOpen,
    pdfPreviewAsset,
    experimentAssets.diagrams.length,
    handleLearnNext,
    handleLearnBack,
    clearSelectedTerminal,
    setFocusedControl,
    toggleTerminalLabels,
    toggleSidebar,
    toggleDiagramPanel,
    closeDiagramPanel,
    closePdfPreview,
  ]);

  const performResetBench = useCallback(() => {
    clearWireTimers();
    const stage0 = getStage(experiment, 0);
    initFromControls(stage0.controls, sessionSeed);
    if (isLearn) {
      clearAllWiresScripted();
    } else if (isSelf) {
      clearAllWires(false);
    }
    resetLabSession();
    prevEventIdsRef.current.clear();
  }, [
    clearWireTimers,
    initFromControls,
    experiment,
    sessionSeed,
    isLearn,
    isSelf,
    clearAllWiresScripted,
    clearAllWires,
    resetLabSession,
  ]);

  useEffect(() => {
    const initialRoute = parsePathRoute(window.location.pathname, getBaseUrl());
    if (initialRoute.screen === 'picker') {
      syncBrowserHistory({ screen: 'picker' }, true);
    } else if (initialRoute.screen === 'mode') {
      useSessionStore.getState().selectExperiment(initialRoute.experimentId);
      goToScreen('mode', { skipHistory: true });
      syncBrowserHistory(initialRoute, true);
    } else {
      enterLabMode(initialRoute.experimentId, initialRoute.mode, {
        replaceHistory: true,
      });
    }
  }, [goToScreen]);

  useEffect(() => {
    const handlePopState = () => {
      const target = parsePathRoute(window.location.pathname, getBaseUrl());
      const current = useSessionStore.getState();

      if (current.screen === 'lab' && target.screen !== 'lab') {
        clearWireTimers();
        performResetBench();
        clearAllWiresScripted();
        setConfirmAction(null);
      }

      if (target.screen === 'picker') {
        goToScreen('picker', { skipHistory: true });
        return;
      }

      if (target.screen === 'mode') {
        if (current.experimentId !== target.experimentId) {
          useSessionStore.getState().selectExperiment(target.experimentId);
        }
        goToScreen('mode', { skipHistory: true });
        return;
      }

      enterLabMode(target.experimentId, target.mode, { skipHistory: true });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [clearWireTimers, performResetBench, clearAllWiresScripted, goToScreen]);

  const handleReplayLearn = useCallback(() => {
    clearWireTimers();
    clearAllWiresScripted();
    const stage0 = getStage(experiment, 0);
    initFromControls(stage0.controls, sessionSeed);
    resetLearnRun();
    prevEventIdsRef.current.clear();
  }, [
    clearWireTimers,
    clearAllWiresScripted,
    initFromControls,
    experiment,
    sessionSeed,
    resetLearnRun,
  ]);

  const switchLabMode = useCallback(
    (targetMode: 'observe' | 'self') => {
      clearWireTimers();
      enterLabMode(experimentId, targetMode);
      prevEventIdsRef.current.clear();
    },
    [clearWireTimers, experimentId],
  );

  const handleObserveMode = useCallback(
    () => switchLabMode('observe'),
    [switchLabMode],
  );

  const handleTryYourself = useCallback(
    () => switchLabMode('self'),
    [switchLabMode],
  );

  const handleBackClick = () => {
    if (isLearn) {
      setConfirmAction('exit-learn');
      return;
    }
    if (isObserve) {
      if (observationRows.length > 0) {
        setConfirmAction('exit-observe');
        return;
      }
      performResetBench();
      clearAllWiresScripted();
      goToScreen('picker');
      return;
    }
    if (wires.length > 0) {
      setConfirmAction('back');
      return;
    }
    performResetBench();
    goToScreen('picker');
  };

  if (screen === 'picker') {
    return (
      <>
        <ExperimentPicker />
        <PdfPanel />
      </>
    );
  }

  if (screen === 'mode') {
    return (
      <>
        <ModeSelect />
        <PdfPanel />
      </>
    );
  }

  const learnControlsLocked = isLearn && learnStepIndex < firstConditionIdx;
  const hasMultipleStages = experiment.stages.length > 1;
  const wiredStageIds = new Set(completedStages[experiment.id] ?? []);
  const canAdvanceStage =
    isSelf &&
    hasMultipleStages &&
    currentStageIndex < experiment.stages.length - 1 &&
    wiredStageIds.has(currentStage.id);

  return (
    <div className="fixed inset-0 flex overflow-x-clip overflow-y-hidden select-none">
      <div className="relative h-full min-w-0 flex-1 overflow-x-clip overflow-y-hidden">
        {workbenchMode === '2d' ? (
          <BenchScene2D
            labOutput={evaluation.output}
            connectionState={evaluation.connectionState}
            focusIds={isLearn ? currentLearnStep.focus : []}
            controlsLocked={learnControlsLocked}
          />
        ) : (
          <BenchScene
            labOutput={evaluation.output}
            connectionState={evaluation.connectionState}
            focusIds={isLearn ? currentLearnStep.focus : []}
            controlsLocked={learnControlsLocked}
          />
        )}

        {/* Top bar */}
        <div className="pointer-events-none absolute inset-x-0 top-2.5 z-20 flex flex-wrap items-center justify-between gap-1.5 px-2.5 md:px-3">
          {/* Left group: Back + mode actions */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleBackClick}
              className="h-8 rounded-full px-2.5 text-xs font-semibold shadow-lg backdrop-blur transition"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: 'var(--vml-text)',
              }}
            >
              ← Back
            </button>

            {!isLearn && (
              <>
                {isSelf && (
                  <button
                    type="button"
                    onClick={() => submitWiring(wires)}
                    className="h-8 rounded-full px-3 text-xs font-bold shadow-lg transition"
                    style={{
                      backgroundColor: 'var(--vml-accent)',
                      color: 'var(--vml-accent-text)',
                    }}
                  >
                    Submit
                  </button>
                )}

                {isSelf && validationResult && (
                  <button
                    type="button"
                    onClick={openLastResult}
                    className="hidden h-8 rounded-full px-2.5 text-xs font-semibold shadow-lg backdrop-blur transition sm:inline-flex sm:items-center"
                    style={{
                      backgroundColor: 'var(--vml-panel)',
                      border: '1px solid var(--vml-border)',
                      color: 'var(--vml-text)',
                    }}
                  >
                    Last result
                  </button>
                )}

                {canAdvanceStage && (
                  <button
                    type="button"
                    onClick={continueToNextStage}
                    className="h-8 rounded-full px-2.5 text-xs font-bold shadow-lg transition"
                    style={{
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                    }}
                  >
                    Next stage →
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmAction('reset')}
                  className="hidden h-8 rounded-full px-2.5 text-xs font-semibold shadow-lg backdrop-blur transition sm:inline-flex sm:items-center"
                  style={{
                    backgroundColor: 'var(--vml-panel)',
                    border: '1px solid var(--vml-border)',
                    color: 'var(--vml-text)',
                  }}
                >
                  Reset
                </button>
              </>
            )}
          </div>

          {/* Stage stepper / tabs when experiment has multiple stages */}
          {hasMultipleStages && (
            <div
              role="tablist"
              aria-label="Experiment stages"
              className="pointer-events-auto flex items-center gap-0.5 rounded-full p-1 shadow-lg backdrop-blur"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: 'var(--vml-text)',
              }}
            >
              {experiment.stages.map((st, idx) => {
                const active = idx === currentStageIndex;
                const wired = wiredStageIds.has(st.id);
                const handleStageSelect = () => {
                  clearWireTimers();
                  if (isObserve) {
                    switchObserveStage(idx);
                  } else if (isSelf) {
                    switchSelfStage(idx);
                  } else if (isLearn) {
                    switchLearnStage(idx);
                  }
                };
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={handleStageSelect}
                    className="h-6 rounded-full px-2.5 text-xs font-semibold transition"
                    style={{
                      backgroundColor: active
                        ? 'var(--vml-accent)'
                        : 'transparent',
                      color: active
                        ? 'var(--vml-accent-text)'
                        : 'var(--vml-text)',
                    }}
                  >
                    {isSelf && wired && !active ? '✓ ' : ''}
                    {idx + 1}. {st.title}
                  </button>
                );
              })}
            </div>
          )}

          {/* Center group: large 3D/2D toggle + per-stage camera presets */}
          <div className="pointer-events-auto order-3 flex w-full flex-wrap items-center justify-center gap-2 sm:order-none sm:w-auto">
            <WorkbenchModeToggle />
            <div
              className="flex items-center gap-0.5 rounded-full p-1 shadow-lg backdrop-blur"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: 'var(--vml-text)',
              }}
            >
              {stageCameraPresets.map((p) => {
                const active = cameraPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCameraPreset(p.id)}
                    className="h-6 rounded-full px-2 text-xs font-medium transition md:px-2.5"
                    style={{
                      backgroundColor: active
                        ? 'var(--vml-accent)'
                        : 'transparent',
                      color: active
                        ? 'var(--vml-accent-text)'
                        : 'var(--vml-text)',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reference assets (diagram available in all lab modes; PDF in Self & Observe) */}
          <div className="pointer-events-auto order-4 flex w-full flex-wrap items-center justify-center gap-1.5 sm:order-none sm:w-auto sm:justify-start">
            <button
              type="button"
              disabled={experimentAssets.diagrams.length === 0}
              onClick={toggleDiagramPanel}
              aria-pressed={diagramPanelOpen}
              aria-label={
                experimentAssets.diagrams.length === 0
                  ? 'Diagram not added yet'
                  : 'View circuit diagram (D)'
              }
              title={
                experimentAssets.diagrams.length === 0
                  ? 'Diagram not added yet'
                  : 'View circuit diagram (D)'
              }
              className="inline-flex h-8 shrink-0 items-center rounded-full px-2.5 text-xs font-medium shadow-lg backdrop-blur transition disabled:cursor-not-allowed disabled:opacity-55"
              style={{
                backgroundColor: diagramPanelOpen
                  ? 'var(--vml-accent)'
                  : 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: diagramPanelOpen
                  ? 'var(--vml-accent-text)'
                  : 'var(--vml-text)',
              }}
            >
              {experimentAssets.diagrams.length === 0
                ? 'Diagram not added yet'
                : 'View circuit diagram (D)'}
            </button>

            {(isSelf || isObserve) && (
              <ExperimentPdfActions pdf={experimentAssets.pdf} variant="topbar" />
            )}
          </div>

          {/* Right group: theme, labels, panel toggle, and phone More menu */}
          <div className="pointer-events-auto order-2 relative flex items-center gap-1.5 sm:order-none">
            <ThemeToggleButton />

            <button
              type="button"
              onClick={toggleTerminalLabels}
              aria-pressed={showTerminalLabels}
              className="hidden h-8 rounded-full px-2.5 text-xs font-medium shadow-lg backdrop-blur transition sm:inline-flex sm:items-center"
              style={{
                backgroundColor: showTerminalLabels
                  ? 'var(--vml-accent)'
                  : 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: showTerminalLabels
                  ? 'var(--vml-accent-text)'
                  : 'var(--vml-text)',
              }}
            >
              Labels (L)
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarOpen ? 'Hide sidebar (S)' : 'Show sidebar (S)'}
              aria-expanded={sidebarOpen}
              className="h-8 rounded-full px-2.5 text-xs font-medium shadow-lg backdrop-blur transition"
              style={{
                backgroundColor: sidebarOpen
                  ? 'var(--vml-accent)'
                  : 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: sidebarOpen
                  ? 'var(--vml-accent-text)'
                  : 'var(--vml-text)',
              }}
            >
              Panel (S)
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              aria-expanded={moreOpen}
              aria-label="More bench actions"
              className="inline-flex h-8 items-center rounded-full px-2.5 text-xs font-semibold shadow-lg backdrop-blur sm:hidden"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: 'var(--vml-text)',
              }}
            >
              More
            </button>

            {moreOpen && (
              <div
                className="absolute top-9 right-0 z-30 flex w-40 flex-col gap-1 rounded-xl p-1.5 shadow-xl sm:hidden"
                style={{
                  backgroundColor: 'var(--vml-tooltip-bg)',
                  border: '1px solid var(--vml-tooltip-border)',
                  color: 'var(--vml-tooltip-text)',
                }}
              >
                {isSelf && validationResult && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      openLastResult();
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-left text-xs font-medium hover:opacity-80"
                  >
                    Last result
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    toggleTerminalLabels();
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-left text-xs font-medium hover:opacity-80"
                >
                  Labels (L): {showTerminalLabels ? 'On' : 'Off'}
                </button>
                {!isLearn && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setConfirmAction('reset');
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-red-400 hover:opacity-80"
                  >
                    Reset bench
                  </button>
                )}
              </div>
            )}

            <div
              className="hidden h-8 items-center rounded-full px-2.5 text-xs shadow-lg backdrop-blur 2xl:inline-flex"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
                color: 'var(--vml-text-muted)',
              }}
            >
              {isSelf && selectedTerminal ? (
                <span>
                  Selected:{' '}
                  <strong style={{ color: 'var(--vml-accent)' }}>
                    {selectedTerminal}
                  </strong>
                </span>
              ) : (
                <span>Wires: {wires.length}</span>
              )}
            </div>
          </div>

          <div className="order-5 flex w-full justify-center md:hidden">
            <ScrollTrouble2DHint inline />
          </div>
        </div>

        <ToastBanner />

        <ScrollTrouble2DHint />

        {isLearn ? (
          <LearnPlayer
            experimentTitle={experiment.title}
            stageTitle={hasMultipleStages ? currentStage.title : undefined}
            step={currentLearnStep}
            stepIndex={learnStepIndex}
            totalSteps={learnSteps.length}
            conditionStatus={learnConditionStatus}
            showNumericReadouts={showNumericReadouts}
            onToggleNumericReadouts={toggleNumericReadouts}
            diagrams={experimentAssets.diagrams}
            diagramPanelOpen={diagramPanelOpen}
            onToggleDiagram={toggleDiagramPanel}
            learnFinished={learnFinished}
            onNext={handleLearnNext}
            onBack={handleLearnBack}
            onSkip={handleLearnSkip}
            onGotIt={ackLearnReading}
            onDoItForMe={applyLearnStepControls}
            onFinish={finishLearn}
            onReplay={handleReplayLearn}
            onObserve={handleObserveMode}
            onTryYourself={handleTryYourself}
            onExit={() => setConfirmAction('exit-learn')}
          />
        ) : isObserve && currentObserveStep ? (
          <ObservePlayer
            stageTitle={hasMultipleStages ? currentStage.title : undefined}
            step={currentObserveStep}
            stepIndex={clampedObserveIndex}
            totalSteps={observeSteps.length}
            readyStatus={observeReadyStatus}
            canAddRow={observeCanAddRow}
            rowCount={observationRows.length}
            diagramCount={experimentAssets.diagrams.length}
            diagramPanelOpen={diagramPanelOpen}
            onToggleDiagram={toggleDiagramPanel}
            onAddRow={() =>
              addObservationRow(
                evaluation.output,
                controlValues,
                evaluation.connectionState.energised,
              )
            }
            onNext={() =>
              setObserveStepIndex(
                Math.min(observeSteps.length - 1, clampedObserveIndex + 1),
              )
            }
            onBack={() =>
              setObserveStepIndex(Math.max(0, clampedObserveIndex - 1))
            }
          />
        ) : isSelf ? (
          <SolutionBanner experiment={experiment} />
        ) : null}

        <DiagramPanel
          open={diagramPanelOpen}
          experimentId={experiment.id}
          experimentTitle={experiment.title}
          diagrams={experimentAssets.diagrams}
          onClose={closeDiagramPanel}
        />
      </div>

      <PdfPanel />

      <RightSidebar
        experiment={experiment}
        controls={currentStage.controls}
        output={evaluation.output}
        energised={evaluation.connectionState.energised}
        controlsLocked={learnControlsLocked}
        unlockHint={
          firstConditionIdx < learnSteps.length
            ? `Unlocks at step ${firstConditionIdx + 1}`
            : undefined
        }
      />

      {isSelf && (
        <ResultModal
          experiment={experiment}
          onRequestReset={() => setConfirmAction('reset')}
        />
      )}

      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        titleId="confirm-action-title"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <h2 id="confirm-action-title" className="text-base font-bold">
            {confirmAction === 'exit-learn'
              ? 'Exit guided walkthrough?'
              : confirmAction === 'exit-observe'
                ? 'Leave pre-wired bench?'
                : confirmAction === 'back'
                  ? 'Leave bench and discard wiring?'
                  : 'Reset the bench?'}
          </h2>
          <p
            className="text-xs leading-relaxed"
            style={{ color: 'var(--vml-text-muted)' }}
          >
            {confirmAction === 'exit-learn'
              ? 'Exiting returns you to mode selection and resets the walkthrough progress.'
              : confirmAction === 'exit-observe'
                ? 'Returning to the experiment picker clears your current observation rows and resets the controls.'
                : confirmAction === 'back'
                  ? 'You have wires placed on the bench. Returning to the experiment picker will clear your current wiring and controls.'
                  : isObserve
                    ? 'This clears observation rows, supply switch, variac knob, meter ranges, load switches, MCB trip, meter damage, and notifications. Pre-wired connections remain unchanged.'
                    : 'This clears all wires, selected terminals, supply switch, variac knob, meter ranges, load switches, MCB trip, meter damage, and notifications.'}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--vml-panel-hover)',
                border: '1px solid var(--vml-border)',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const action = confirmAction;
                setConfirmAction(null);
                performResetBench();
                if (action === 'exit-observe') {
                  clearAllWiresScripted();
                  goToScreen('picker');
                } else if (action === 'exit-learn') {
                  goToScreen('mode');
                } else if (action === 'back') {
                  goToScreen('picker');
                }
              }}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
            >
              {confirmAction === 'exit-learn'
                ? 'Exit walkthrough'
                : confirmAction === 'back' || confirmAction === 'exit-observe'
                  ? 'Leave bench'
                  : 'Reset bench'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default App;
