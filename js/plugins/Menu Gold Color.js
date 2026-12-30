(function() {

    Window_Base.prototype.drawCurrencyValue = function(value, unit, x, y, width) {
        var unitWidth = Math.min(80, this.textWidth(unit));

        this.resetTextColor();
        this.drawText(value, x, y, width - unitWidth - 6, 'right');

        this.changeTextColor("#FFD700");
        this.drawText(unit, x + width - unitWidth, y, unitWidth, 'right');
    };

})();