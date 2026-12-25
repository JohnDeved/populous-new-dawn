#include "../original.h"

// 0040c880
/* Load the building shape table from objects/shapes.dat and turn its mask offsets into pointers */

undefined1 load_shapes(void)

{
  byte *masks;
  int i;

  if ((char)read_obj_hdr(s_objects_shapes_ver_005998b0,2) != '\0') {
    if ((char)load_resource_list(&shapes_resource) != '\0') {
      masks = (byte *)(shapes + shapes_offset);
      for (i = 0; i < (int)shapes_offset; i = i + 1) {
        shapes[i].mask = masks + (int)shapes[i].mask;
      }
    }
  }
  return 1;
}
