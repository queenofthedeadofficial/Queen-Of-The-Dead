/*:
 * @plugindesc Minimal boss scaling system based on Variable 129.
 * @author ChatGPT
 *
 * @help
 * ============================================================================
 * Overview
 * ============================================================================
 *
 * Enemies tagged with:
 *
 *   <Boss>
 *
 * will receive permanent scaling based on Variable 129.
 *
 * For EACH point in Variable 129:
 *
 * - +10 Max HP
 * - 2 random stat increases distributed between:
 *      ATK
 *      DEF
 *      MAT
 *      MDF
 *      AGI
 *
 * ============================================================================
 * Shared Scaling Groups
 * ============================================================================
 *
 * Enemy IDs:
 *   6 and 7
 * share identical scaling rolls.
 *
 * Enemy IDs:
 *   25, 26, 27, 28
 * share identical scaling rolls.
 *
 * Every other boss scales independently.
 *
 * ============================================================================
 * Notes
 * ============================================================================
 *
 * Scaling is deterministic and save-safe.
 *
 * Stat rolls are generated from:
 *   Enemy ID
 *   Current Variable 129 value
 *
 * Meaning:
 * - enemies keep consistent scaling
 * - scaling does NOT reroll every battle
 * - increasing Variable 129 extends progression naturally
 *
 * ============================================================================
 */

(function() {

    'use strict';

    const SCALE_VARIABLE = 129;

    // =========================================================================
    // Shared scaling groups
    // =========================================================================

    const SharedGroups = [
        [6, 7],
        [25, 26, 27, 28]
    ];

    function getGroupLeader(enemyId) {

        for (const group of SharedGroups) {
            if (group.includes(enemyId)) {
                return group[0];
            }
        }

        return enemyId;
    }

    // =========================================================================
    // Deterministic RNG
    // =========================================================================

    function seededRandom(seed) {
        const x = Math.sin(seed) * 10000;
        return x - Math.floor(x);
    }

    function randomInt(seed, max) {
        return Math.floor(seededRandom(seed) * max);
    }

    // =========================================================================
    // Generate scaling bonuses
    // =========================================================================

    function generateBonuses(enemyId, progress) {

        const leaderId = getGroupLeader(enemyId);

        const bonuses = {
            hp: progress * 10,
            atk: 0,
            def: 0,
            mat: 0,
            mdf: 0,
            agi: 0
        };

        // Params:
        // 0 = atk
        // 1 = def
        // 2 = mat
        // 3 = mdf
        // 4 = agi

        for (let level = 1; level <= progress; level++) {

            for (let roll = 0; roll < 2; roll++) {

                const seed =
                    (leaderId * 100000) +
                    (level * 100) +
                    roll;

                const param = randomInt(seed, 5);

                switch (param) {

                    case 0:
                        bonuses.atk++;
                        break;

                    case 1:
                        bonuses.def++;
                        break;

                    case 2:
                        bonuses.mat++;
                        break;

                    case 3:
                        bonuses.mdf++;
                        break;

                    case 4:
                        bonuses.agi++;
                        break;
                }
            }
        }

        return bonuses;
    }

    // =========================================================================
    // Apply bonuses
    // =========================================================================

    const _Game_Enemy_paramBase = Game_Enemy.prototype.paramBase;

    Game_Enemy.prototype.paramBase = function(paramId) {

        let value = _Game_Enemy_paramBase.call(this, paramId);

        const enemy = this.enemy();

        if (!enemy.meta.Boss) {
            return value;
        }

        const progress = $gameVariables.value(SCALE_VARIABLE);

        if (progress <= 0) {
            return value;
        }

        const bonuses = generateBonuses(enemy.id, progress);

        switch (paramId) {

            case 0: // MHP
                value += bonuses.hp;
                break;

            case 2: // ATK
                value += bonuses.atk;
                break;

            case 3: // DEF
                value += bonuses.def;
                break;

            case 4: // MAT
                value += bonuses.mat;
                break;

            case 5: // MDF
                value += bonuses.mdf;
                break;

            case 6: // AGI
                value += bonuses.agi;
                break;
        }

        return value;
    };

})();