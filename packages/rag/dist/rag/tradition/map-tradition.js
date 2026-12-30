"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapUserReligionToTradition = mapUserReligionToTradition;
const MAP = {
    catholic: 'catholic',
    muslim: 'muslim',
    islam: 'muslim',
    protestant: 'protestant',
    adventist: 'protestant',
    orthodox: 'protestant',
};
function mapUserReligionToTradition(religionType) {
    if (!religionType)
        return null;
    const key = religionType.trim().toLowerCase();
    return MAP[key] ?? null;
}
//# sourceMappingURL=map-tradition.js.map