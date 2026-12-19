// An integer stays an integer in existing courses. Multi-select uses a list.
const picks = value => Array.isArray(value) ? value : value == null ? [] : [value];
function complete(value, expected) {
 const actual = picks(value);
 return actual.length === picks(expected).length && new Set(actual).size === actual.length;
}
function matchesAnswer(value, expected) {
 return complete(value, expected) && picks(expected).every(i => picks(value).includes(i));
}
function toggleChoice(current, choice, limit) {
 const values = picks(current);
 if(values.includes(choice)) return values.filter(i => i !== choice);
 return values.length < limit ? [...values,choice] : values;
}
