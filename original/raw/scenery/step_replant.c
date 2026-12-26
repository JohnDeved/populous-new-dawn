#include "../original.h"

// 004a8370
/* Wait out the regrowth time, then plant a tree with 100 wood on a free cell. */

void step_replant(T_object *object)

{
  char cVar1;
  int iVar2;
  T_object *object_00;
  struct __attribute__((packed)) { undefined4 local_c; T_position local_8; char tail[2]; } frame_c;

  iVar2 = *(int *)&object->field_0x6c + -1;
  *(int *)&object->field_0x6c = iVar2;
  if (iVar2 < 1) {
    PART(frame_c.local_c,0,2) = object->x;
    PART(frame_c.local_c,2,2) = object->y;
    cVar1 = find_replant_site((ushort *)&frame_c.local_c);
    if (cVar1 != '\0') {
      frame_c.local_8.height = 0;
      frame_c.local_8.x = (ushort)frame_c.local_c;
      frame_c.local_8.y = PART(frame_c.local_c,2,2);
      object_00 = create_object((byte)*(undefined2 *)&object->field_0x68,
                                (byte)*(undefined2 *)&object->field_0x6a,object->tribe,&frame_c.local_8);
      if (object_00 != (T_object *)0x0) {
        *(short *)&object_00->field_0x86 = unit_type_array_scenery[object_00->model].growth;
        *(undefined2 *)&object_00->field_0x84 = 0;
        take_timber(object_00,100,-1);
        remove_object(object);
        return;
      }
      *(undefined4 *)&object->field_0x6c = 0x100;
      return;
    }
    *(undefined4 *)&object->field_0x6c = 0x100;
  }
  return;
}
