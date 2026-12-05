/** Port of Kinoko source/game/field/jugem/JugemDirector.{hh,cc}. */

import { KartObjectManager } from '../../kart/KartObjectManager';
import { RaceManager } from '../../system/RaceManager';
import { JugemUnit } from './JugemUnit';

let s_instance: JugemDirector | null = null; ///< @addr{0x809C28B8}

/** Manager class for the lifecycle of Jugem objects for players. */
export class JugemDirector {
    private m_units: JugemUnit[] = [];

    /** @addr{0x8071E638} */
    init(): void {
        this.createUnits();
        for (const u of this.m_units) u.init();
    }

    /** @addr{8071E6C0} */
    calc(): void {
        for (const u of this.m_units) u.calc();
    }

    /** @addr{0x8071E270} */
    static CreateInstance(): JugemDirector {
        if (s_instance) throw new Error('JugemDirector already exists');
        s_instance = new JugemDirector();
        return s_instance;
    }

    /** @addr{0x809C28B8} */
    static Instance(): JugemDirector {
        // Non-null for convenience (C++ returns a possibly-null pointer).
        return s_instance!;
    }

    /** @addr{0x8071E2FC} */
    static DestroyInstance(): void {
        s_instance = null;
    }

    /** @addr{0x8071E330} */
    private constructor() {
        this.m_units = [];
    }

    /** @addr{0x8071E480} */
    private createUnits(): void {
        const count = RaceManager.Instance().playerCount();
        this.m_units = [];
        for (let i = 0; i < count; ++i) {
            const kartObj = KartObjectManager.Instance()!.object(i);
            const unit = new JugemUnit(kartObj);
            unit.createSwitchRace(i);
            this.m_units.push(unit);
        }
    }
}
