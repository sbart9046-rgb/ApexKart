/** Port of Kinoko source/game/system/KPadDirector.{hh,cc}. */

import { KPadGhostController, KPadHostController, KPadPlayer } from './KPadController';

let s_instance: KPadDirector | null = null; ///< @addr{0x809BD70C}

/**
 * The highest level abstraction for controller processing.
 * @addr{0x809BD70C}
 */
export class KPadDirector {
    private m_playerInputs: KPadPlayer[];
    private m_ghostController: KPadGhostController;
    private m_hostControllers: KPadHostController[];

    /** @addr{0x805238F0} */
    calc(): void {
        this.calcPads();
        for (const p of this.m_playerInputs) {
            if (p.controller()) p.calc();
        }
    }

    /** @addr{0x805237E8} */
    calcPads(): void {
        this.m_ghostController.calc();
        for (const h of this.m_hostControllers) {
            h.calc();
        }
    }

    /** @addr{0x80523724} */
    clear(): void {}

    /** @addr{0x80523690} */
    reset(): void {
        for (const p of this.m_playerInputs) {
            if (p.controller()) p.reset();
        }
    }

    /** @addr{0x80524580} */
    startGhostProxies(): void {
        for (const p of this.m_playerInputs) {
            if (p.controller()) p.startGhostProxy();
        }
    }

    /** @addr{0x805245DC} */
    endGhostProxies(): void {
        for (const p of this.m_playerInputs) {
            if (p.controller()) p.endGhostProxy();
        }
    }

    playerInput(idx = 0): KPadPlayer {
        return this.m_playerInputs[idx]!;
    }

    hostController(idx = 0): KPadHostController {
        return this.m_hostControllers[idx]!;
    }

    /** @addr{0x8052453C} */
    setGhostPad(inputs: Uint8Array | null, driftIsAuto: boolean, idx = 0): void {
        this.m_playerInputs[idx]!.setGhostController(this.m_ghostController, inputs, driftIsAuto);
    }

    setHostPad(driftIsAuto: boolean, idx = 0): void {
        this.m_playerInputs[idx]!.setHostController(this.m_hostControllers[idx]!, driftIsAuto);
    }

    /** @addr{0x8052313C} */
    static CreateInstance(): KPadDirector {
        if (s_instance) throw new Error('KPadDirector already exists');
        return (s_instance = new KPadDirector());
    }

    /** @addr{0x8052318C} */
    static DestroyInstance(): void {
        s_instance = null;
    }

    static Instance(): KPadDirector {
        // Non-null for convenience (C++ returns a possibly-null pointer).
        return s_instance!;
    }

    /** @addr{0x805232F0} */
    private constructor() {
        this.m_playerInputs = Array.from({ length: 12 }, () => new KPadPlayer());
        this.m_ghostController = new KPadGhostController();
        this.m_hostControllers = Array.from({ length: 12 }, () => new KPadHostController());
    }
}
