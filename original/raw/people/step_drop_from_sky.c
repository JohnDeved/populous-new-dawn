#include "../original.h"

// 004df450
/* State 37, never entered */

byte step_drop_from_sky(T_person *person)

{
  uint uVar1;
  short sVar2;
  int iVar3;
  uint extraout_EAX;
  T_object *poVar4;
  uint extraout_EAX_00;
  uint uVar5;
  uint extraout_EAX_01;
  ushort uVar6;
  byte bVar7;

  bVar7 = person->substate;
  if (bVar7 == 0) {
    uVar5 = person->flags2;
    if ((uVar5 & 0x40000000) != 0) {
      person->timer = 0x14;
      uVar5 = uVar5 & 0xbfffffff;
      person->flags2 = uVar5;
    }
    sVar2 = person->timer + -1;
    uVar5 = CONCAT22((short)(uVar5 >> 0x10),sVar2);
    person->timer = sVar2;
    if (sVar2 < 1) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return uVar5 & 0xffffff00;
    }
    goto LAB_004df660;
  }
  if (bVar7 == 1) {
    uVar5 = person->flags2;
    if ((uVar5 & 0x40000000) != 0) {
      person->flags2 = uVar5 & 0xbfffffff;
      person->flags2 = uVar5 & 0xbfffbfff;
      if (person->model != 7) {
        person->flags4 = person->flags4 & 0xffffff7f;
      }
      insert_object_in_cell((T_object *)person,&person->x);
      iVar3 = calc_point_height(person->x,person->y);
      person->flags2 = person->flags2 | 0x80000;
      person->height = (short)iVar3;
      person->flags4 = person->flags4 | 0x400;
      person->height = person->height + 0x400;
      set_person_animation(person,person_animation_rows[person->model + 0x12]);
      uVar5 = extraout_EAX;
    }
    if (((person->flags2 & 0x80000) == 0) && ((person->flags4 & 0x400) == 0)) {
      person->life = person->max_life;
      poVar4 = create_object(7,8,person->tribe,(T_position *)&person->x);
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      return (uint)poVar4 & 0xffffff00;
    }
    goto LAB_004df660;
  }
  if (bVar7 != 2) {
    return 0;
  }
  uVar5 = person->flags2;
  if ((uVar5 & 0x40000000) != 0) {
    uVar1 = person->flags4;
    person->flags2 = uVar5 & 0xbfffffff;
    person->flags4 = uVar1 & 0xffffdfff;
    person->timer = 4;
    person->speed = 0;
    uVar6 = (person->cargo == 0) - 1 & 4;
    if (((uVar5 & 0x80000) != 0) && (uVar6 = 0xc, (uVar1 & 0x400) == 0)) {
      uVar6 = 2;
      person->flags2 = uVar5 & 0xbfff7fff;
    }
    set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar6 * 9]);
    uVar5 = extraout_EAX_00;
  }
  sVar2 = person->timer + -1;
  uVar5 = CONCAT22((short)(uVar5 >> 0x10),sVar2);
  person->timer = sVar2;
  if (0 < sVar2) goto LAB_004df660;
  uVar5 = cancel_obstacle_steering((T_object *)person);
  if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    if (((byte)game_state.game_flags & 2) == 0) {
      bVar7 = person->model;
LAB_004df62a:
      bVar7 = person_types[bVar7].default_state;
    }
    else {
      bVar7 = person->model;
      if (bVar7 != 7) goto LAB_004df62a;
      bVar7 = 0x27;
    }
    empty_unit_function(person);
    person->state = bVar7;
    init_object_state((T_object *)person);
    uVar5 = extraout_EAX_01;
  }
  if (person->model == 7) {
    person->flags4 = person->flags4 | 0x80;
    uVar5 = select_person_and_crew(person,'\0',0);
  }
LAB_004df660:
  return uVar5 & 0xffffff00;
}
