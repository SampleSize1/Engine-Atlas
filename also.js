// @ts-check
// Engine Atlas: the other names a piece answers to in Name it, beside its anatomical name (and the name the atlas shows it
// by): by its English anatomical name (data.js: tech), the names as written in English. What is here: a name doctors,
// textbooks or the trade use for that same piece ("sump", "con rods"). What is not: the rest of its hint, the text in
// brackets after its name, which helps to place it and is no answer (an everyday word, where it is, what it does).
// A name that is a piece of the hint counts in every language whose hint has its pieces in the same places; any other
// counts as it is, in every language. Written by hand; tests/unit/atlas-engine/ holds each to a piece of this atlas,
// and to its being that piece's alone or shared with a whole it is part of (answers.js, alsoNames).
/** @type {Record<string, string[]>} */
export default {
	"Valve cover": ["cam cover", "rocker cover"],
	"Ignition coils": ["coil packs"],
	"Oil pan": ["sump"],
	"Oil drain plug": ["sump plug"],
	"Intake manifold": ["inlet manifold"],
	"Exhaust manifold": ["header"],
	"Catalytic converter": ["cat"],
	"Oxygen sensor": ["O2 sensor", "lambda sensor"],
	"Crankshaft pulley": ["harmonic balancer"],
	"Serpentine belt": ["accessory belt", "drive belt"],
	"Water pump": ["coolant pump"],
	"Thermostat housing": ["coolant outlet"],
	"Starter motor": ["starter"],
	"Oil pressure switch": ["oil pressure sensor"],
	"Crankshaft position sensor": ["crank sensor"],
	"Camshaft position sensor": ["cam sensor"],
	"Timing cover": ["front cover"],
	"Cylinder head": ["head"],
	"Cylinder block": ["engine block"],
	"Camshaft sprockets": ["cam gears"],
	"Crankshaft sprocket": ["crank gear"],
	"Camshafts": ["cams"],
	"Camshaft bearing caps": ["cam caps"],
	"Tappets": ["bucket lifters", "cam followers"],
	"Intake valves": ["inlet valves"],
	"Piston pins": ["wrist pins", "gudgeon pins"],
	"Connecting rods": ["con rods"],
	"Connecting rod bearings": ["big-end shells"],
	"Connecting rod caps": ["big-end caps"],
	"Crankshaft": ["crank"],
	"Main bearings": ["crankshaft bearing shells"],
	"Main bearing caps": ["main caps"],
};
