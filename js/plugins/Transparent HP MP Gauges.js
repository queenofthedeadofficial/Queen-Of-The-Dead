/*:
 * @plugindesc Transparent gauges + white text + HP/MP current/max display
 */

(function() {

const _Window_Base_drawGauge = Window_Base.prototype.drawGauge;

Window_Base.prototype.drawGauge = function(x, y, width, rate, color1, color2) {
    color1 = 'rgba(0,0,0,0)';
    color2 = 'rgba(0,0,0,0)';
    _Window_Base_drawGauge.call(this, x, y, width, rate, color1, color2);
};

Window_Base.prototype.gaugeBackColor = function() {
    return 'rgba(0,0,0,0)';
};

Window_Base.prototype.hpColor = function() {
    return '#ffffff';
};

Window_Base.prototype.mpColor = function() {
    return '#ffffff';
};

Window_Base.prototype.systemColor = function() {
    return '#ffffff';
};

//
// Draw HP label + current / max
//
Window_Base.prototype.drawActorHp = function(actor, x, y, width) {
    width = width || 186;

    const labelWidth = 44;

    // HP label (green)
    this.changeTextColor('#b0ff90');
    this.drawText(TextManager.hpA, x, y, labelWidth);

    // IMPORTANT: reset before drawing numbers
    this.resetTextColor();

    // value (white)
    this.changeTextColor('#b0ff90');
    this.drawText(`${actor.hp} / ${actor.mhp}`, x + labelWidth, y, width - labelWidth, 'right');

    this.resetTextColor();
};

Window_Base.prototype.drawActorMp = function(actor, x, y, width) {
    width = width || 186;

    const labelWidth = 44;

    // MP label (purple)
    this.changeTextColor('#8cfffb');
    this.drawText(TextManager.mpA, x, y, labelWidth);

    // reset before values
    this.resetTextColor();

    // value (white)
    this.changeTextColor('#8cfffb');
    this.drawText(`${actor.mp} / ${actor.mmp}`, x + labelWidth, y, width - labelWidth, 'right');

    this.resetTextColor();
};

//
// Hide enemy names drawn by YEP Visual HP Gauge
//
if (typeof Sprite_EnemyHPGauge !== 'undefined') {
    Sprite_EnemyHPGauge.prototype.drawName = function() {
        // do nothing
    };
}

})();