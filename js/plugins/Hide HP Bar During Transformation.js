
/*:
 * @plugindesc Resets YEP Visual HP Gauge animation when transforming from a hidden-gauge enemy.
 * @author Andrew
 *
 * @help
 * Place below YEP_X_VisualHpGauge.js.
 *
 * When an enemy with <Hide HP Gauge> transforms:
 * - The old HP gauge animation is reset.
 * - The transformed enemy's actual HP is displayed immediately.
 * - The transformed enemy can display its HP gauge normally.
 * - No HP or MP values are modified.
 */

(function() {

    // ---------------------------------------------------------
    // Enemy Transformation
    // ---------------------------------------------------------

    var _Game_Enemy_transform =
        Game_Enemy.prototype.transform;

    Game_Enemy.prototype.transform = function(enemyId) {

        // Check the original enemy's gauge setting.
        var resetGauge = this.enemy().hideHpGauge;

        // Execute the normal transformation.
        _Game_Enemy_transform.call(this, enemyId);

        // Request a gauge reset if the original was hidden.
        if (resetGauge) {
            this._resetVisualHpGauge = true;
        }
    };

    // ---------------------------------------------------------
    // Visual HP Gauge Reset
    // ---------------------------------------------------------

    if (typeof Window_VisualHPGauge !== 'undefined') {

        var _Window_VisualHPGauge_updateHpPosition =
            Window_VisualHPGauge.prototype.updateHpPosition;

        Window_VisualHPGauge.prototype.updateHpPosition =
            function() {

                if (this._battler &&
                    this._battler._resetVisualHpGauge) {

                    // Synchronize both gauge values with actual HP.
                    this._currentHpValue = this._battler.hp;
                    this._displayedValue = this._battler.hp;

                    // Cancel the old HP drain animation.
                    this._dropSpeed = 0;

                    // Refresh the gauge immediately.
                    this._requestRefresh = true;

                    // Allow future HP changes to animate normally.
                    this._battler._resetVisualHpGauge = false;

                    return;
                }

                _Window_VisualHPGauge_updateHpPosition.call(this);
            };
    }

})();
