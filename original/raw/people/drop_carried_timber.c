#include "../original.h"

// 004d58c0
/* Turn carried wood into log piles on the ground, one per 100. */

void drop_carried_timber(T_person *person,char at_person)

{
  T_object *object;
  int iVar1;

  iVar1 = (int)person->cargo;
  if (iVar1 != 0) {
    if (0 < iVar1) {
      do {
        object = create_object(5,0xb,0xff,(T_position *)&person->x);
        if (object == (T_object *)0x0) break;
        if (at_person != '\0') {
          move_object(object,(T_position *)&person->x);
        }
        iVar1 = iVar1 + -100;
        play_sound(person,0xb,0);
      } while (0 < iVar1);
    }
    if (iVar1 < 0) {
      iVar1 = 0;
    }
    person->cargo = (short)iVar1;
  }
  return;
}
