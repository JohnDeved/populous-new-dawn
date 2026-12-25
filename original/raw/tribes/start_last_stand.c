#include "../original.h"

// 0041ca10
/* Command 1221: take the whole tribe out of vehicles, drop Spy disguises, remove ghosts, then order
   everybody to attack Blue */

void start_last_stand(T_tribe *tribe)

{
  sbyte sVar1;
  T_person *ppVar2;
  T_object *poVar3;
  uint uVar4;
  T_person *person;
  T_object *poVar5;
  uint uVar6;

  sVar1 = tribe->index;
  ppVar2 = tribe->people;
  while (person = ppVar2, poVar3 = objects_active, person != (T_person *)0x0) {
    ppVar2 = (T_person *)person->next_in_list;
    if ((person->model != 7) && (person->vehicle != 0)) {
      leave_vehicle(person,'\x01');
    }
    if (person->model == 8) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      uVar4 = uVar6 >> 0xd;
      game_state.random = uVar4 | uVar6 * 0x80000;
      person->life = ((ushort)uVar4 & 0x3f) + 0x20;
    }
    if ((person->flags4 & 0x4000) != 0) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      uVar4 = uVar6 >> 0xd;
      game_state.random = uVar4 | uVar6 * 0x80000;
      person->hypnotise_time = ((byte)uVar4 & 0x3f) + 8;
    }
    if ((person->flags4 & 0x800) != 0) {
      delete_object(person);
    }
    if (person->model == 5) {
      drop_spy_disguise(person);
    }
  }
  while (poVar5 = poVar3, poVar5 != (T_object *)0x0) {
    poVar3 = poVar5->next;
    if ((((poVar5->tribe == sVar1) && (poVar5->class == 10)) && (poVar5->model == 0xc)) &&
       (poVar5->field_0x75 == '\a')) {
      delete_object(poVar5);
    }
  }
  order_forced_attack(tribe);
  return;
}
