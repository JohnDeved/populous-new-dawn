#include "../original.h"

// 00511f70
/* Kill up to 7 people in the target cell and create the bolt */

void strike_lightning(T_object *object)

{
  uint uVar1;
  T_person *ppVar2;
  bool bVar3;
  bool bVar4;
  ushort uVar5;
  T_object *poVar6;
  int iVar7;
  undefined2 local_6;

  bVar4 = false;
  poVar6 = create_object(7,0x20,object->tribe,(T_position *)&object->x);
  if (poVar6 != (T_object *)0x0) {
    poVar6->flags2 = poVar6->flags2 | 0x4000;
    poVar6->render_flags = poVar6->render_flags & 0xffef;
    poVar6->flags4 = poVar6->flags4 | 0x200;
    set_object_model(&poVar6->sprite,0x29,0x551);
    if ((poVar6->flags2 & 0x100000) == 0) {
      empty_unit_function(poVar6);
      poVar6->state = 0x24;
      init_object_state(poVar6);
    }
    *(undefined2 *)&poVar6->field_0x6c = 8;
  }
  poVar6 = create_object(7,0x1e,object->tribe,(T_position *)&object->x);
  if (poVar6 != (T_object *)0x0) {
    uVar5 = object->turn_to_y;
    poVar6->turn_to_x = object->turn_to_x;
    poVar6->turn_to_y = uVar5;
    *(undefined2 *)&poVar6->field_0x5b = *(undefined2 *)&object->field_0x5b;
    if ((PTR_008922e8 != (T_object *)0x0) && (object->tribe != player_tribe)) {
      bVar4 = true;
    }
    local_6 = CONCAT11((char)(poVar6->turn_to_y >> 8),(char)(poVar6->turn_to_x >> 8));
    iVar7 = 0;
    poVar6 = object_by_id
             [(short)(&game_state.cells[0].first_object)
                     [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
    while ((poVar6 != (T_object *)0x0 && (iVar7 <= lightning_kills))) {
      if (poVar6->class == 1) {
        bVar3 = true;
        if (poVar6->model == 7) {
          if (poVar6->tribe == object->tribe) {
LAB_005120a0:
            bVar3 = false;
          }
        }
        else if (poVar6->model == 8) goto LAB_005120a0;
        uVar1 = poVar6->flags3;
        if ((uVar1 & 0x20000) != 0) {
          bVar3 = false;
        }
        if ((uVar1 & 0x8000) != 0) {
          bVar3 = false;
        }
        if (bVar3) {
          *(undefined2 *)&poVar6->field_0x6e = 0;
          iVar7 = iVar7 + 1;
          note_attacker_tribe(poVar6,CONCAT31((int3)(uVar1 >> 8),object->tribe));
          if ((poVar6->flags2 & 0x100000) == 0) {
            poVar6->field_0x7d = poVar6->state;
            empty_unit_function(poVar6);
            poVar6->state = 0x2c;
            init_object_state(poVar6);
          }
        }
      }
      poVar6 = object_by_id[poVar6->cell_next];
    }
    if (((bVar4) && (ppVar2 = game_state.tribes[player_tribe].shaman, ppVar2 != (T_person *)0x0)) &&
       (ppVar2->state == 0x2a)) {
      ppVar2->flags2 = ppVar2->flags2 & 0xffefffff;
      ppVar2 = game_state.tribes[player_tribe].shaman;
      if ((ppVar2->flags2 & 0x100000) == 0) {
        ppVar2->previous_state = ppVar2->state;
        empty_unit_function(ppVar2);
        ppVar2->state = 3;
        init_object_state((T_object *)ppVar2);
      }
      note_attacker_tribe(game_state.tribes[player_tribe].shaman,object->tribe);
    }
  }
  remove_object(object);
  return;
}
