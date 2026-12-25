#include "../original.h"

// 004d7fd0
/* Replace a wild person with a new Brave of a tribe on the same spot. */

T_object * convert_wild_person(T_person *wild,byte tribe,short *goal)

{
  char cVar1;
  T_object *object;
  T_object *poVar2;
  undefined2 unaff_retaddr;

  *(int *)creation_args_top = (int)*goal;
  *(int *)&creation_args_top->field_0x4 = (int)goal[1];
  creation_args_top->unit_ptr = (T_object *)(int)(short)wild->angle;
  *(undefined4 *)&creation_args_top->field_0xc = 0;
  *(undefined4 *)&creation_args_top->field_0x10 = 0;
  creation_args_top = creation_args_top + 1;
  has_creation_args = 1;
  object = create_object(1,2,tribe,(T_position *)&wild->x);
  if (object != (T_object *)0x0) {
    if ((wild->task_flags & 2) == 0) {
      object->flags4 = object->flags4 | 0x40000;
    }
    poVar2 = create_object(7,0x3a,0xff,(T_position *)&wild->x);
    if (poVar2 != (T_object *)0x0) {
      play_sound(wild,5,0);
      *(ushort *)&poVar2->field_0x72 = object->id;
      if ((((byte)level_flags & 4) != 0) && (object->tribe == player_tribe)) {
        cVar1 = is_unexplored_ahead(object);
        if (cVar1 != '\0') {
          reveal_cells(2,CONCAT22(unaff_retaddr,
                                  CONCAT11((char)(object->y >> 8),(char)(object->x >> 8))) &
                         0xfffffefe);
        }
      }
    }
    remove_person(wild);
  }
  return object;
}
