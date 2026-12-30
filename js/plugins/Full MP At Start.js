(function() {
    var _Game_Actor_onBattleStart = Game_Actor.prototype.onBattleStart;
    Game_Actor.prototype.onBattleStart = function() {
        _Game_Actor_onBattleStart.call(this);
        var hasFullMp = this.equips().some(function(item) {
            return item && item.meta.FullMPStart;
        });
        if (hasFullMp) this.setMp(this.mmp);
    };
})();