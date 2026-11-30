import {createPrologueWorld as createLegacyWorld} from './legacy-prologue-world.js';
import {createImportedApartment} from './imported-apartment.js';
import {createImportedExterior} from './imported-exterior.js';
import {createImportedHouse} from './imported-house.js';
export function createPrologueWorld(kind,dashboard,options={}){
 if(kind==='exterior'&&!options.legacy)return createImportedExterior();
 if(kind==='house')return createImportedHouse();
 if(kind==='rental'&&!options.legacy)return createImportedApartment(dashboard,options);
 return createLegacyWorld(kind,dashboard);
}
