#include "../original.h"

// 0050bc90
/* Set colour, life, first size, last size and size step of a ring effect */

void __cdecl
init_shrinking_ring(T_object *object,byte colour,short life,short first_size,short last_size,
                   short size_step)

{
  object->field_0x68 = colour;
  *(short *)&object->field_0x6a = life;
  *(short *)&object->field_0x6e = first_size;
  *(short *)&object->field_0x70 = last_size;
  *(short *)&object->field_0x72 = size_step;
  *(short *)&object->field_0x6c = first_size;
  return;
}
