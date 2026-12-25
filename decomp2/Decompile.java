// Ghidra post-script: apply names.json, export the call graph, write C for every function.
// Arguments: names.json, output directory, "c" or "graph" (graph skips the C output), threads.
import com.google.gson.*;
import ghidra.app.cmd.disassemble.DisassembleCommand;
import ghidra.app.decompiler.*;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.*;
import ghidra.program.model.data.*;
import ghidra.program.model.listing.*;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.reloc.Relocation;
import ghidra.program.model.symbol.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;

public class Decompile extends GhidraScript {
    private final Map<String, JsonObject> structs = new LinkedHashMap<>();
    private final Map<String, Structure> types = new HashMap<>();
    private final List<String> problems = Collections.synchronizedList(new ArrayList<>());

    public void run() throws Exception {
        String[] args = getScriptArgs();
        JsonObject names = JsonParser.parseString(Files.readString(Path.of(args[0]))).getAsJsonObject();
        Path out = Path.of(args[1]);
        Files.createDirectories(out);
        JsonObject functions = names.getAsJsonObject("functions");
        recoverSwitches();
        createFunctions(functions.keySet());
        applyTypes(names.getAsJsonObject("structs"));
        applyGlobals(names.getAsJsonObject("globals"));
        applyFunctions(functions);
        exportGraph(out.resolve("graph.json"));
        if (args[2].equals("c")) decompile(functions, out, Integer.parseInt(args[3]));
        Files.write(out.resolve("problems.txt"), new TreeSet<>(problems));
        Files.writeString(out.resolve("complete"), "ok\n");
    }

    // ---- code the automatic analysis misses ----

    // JMP [register*4 + table] with the table in the code section: read the cases from the table.
    private void recoverSwitches() throws Exception {
        for (int pass = 0, made = 1; made > 0 && pass < 5; pass++) {
            made = 0;
            for (Instruction jump : currentProgram.getListing().getInstructions(true)) {
                if (!jump.getFlowType().isJump() || !jump.getFlowType().isComputed()) continue;
                var text = java.util.regex.Pattern.compile("\\*0x4 \\+ 0x([0-9a-f]+)]").matcher(jump.toString());
                Function function = getFunctionContaining(jump.getAddress());
                if (function == null || !text.find()) continue;
                Address slot = toAddr(text.group(1));
                if (!getMemoryBlock(slot).isExecute()) continue;
                ArrayList<Address> cases = new ArrayList<>();
                while (currentProgram.getRelocationTable().hasRelocation(slot) && getInstructionContaining(slot) == null
                       && (cases.isEmpty() || !hasOtherTable(slot, jump))) {
                    cases.add(toAddr(getInt(slot) & 0xffffffffL));
                    slot = slot.add(4);
                }
                boolean known = true;
                for (Address target : cases) known &= function.getBody().contains(target);
                if (known) continue;
                for (Address target : cases) {
                    if (getFunctionAt(target) != null) removeFunction(getFunctionAt(target)); // a case, not a function
                    disassemble(target);
                    jump.addMnemonicReference(target, RefType.COMPUTED_JUMP, SourceType.USER_DEFINED);
                }
                new ghidra.program.model.pcode.JumpTable(jump.getAddress(), cases, true, 0).writeOverride(function);
                ghidra.app.cmd.function.CreateFunctionCmd.fixupFunctionBody(currentProgram, function, monitor);
                println("Switch at " + jump.getAddress() + " in " + function.getName() + ": " + cases.size() + " cases");
                made++;
            }
        }
    }

    private boolean hasOtherTable(Address slot, Instruction jump) {
        for (Reference reference : getReferencesTo(slot))
            if (!reference.getFromAddress().equals(jump.getAddress())) return true;
        return false;
    }

    private void createFunctions(Set<String> known) throws Exception {
        for (String entry : known) createAt(toAddr(entry), true);
        // Every absolute address in the image has a relocation. One that points at code
        // outside any function is a callback, a table entry or a virtual method.
        for (int pass = 0; pass < 3; pass++) {
            int made = 0;
            Iterator<Relocation> relocations = currentProgram.getRelocationTable().getRelocations();
            while (relocations.hasNext()) {
                Address source = relocations.next().getAddress();
                Address target;
                try { target = toAddr(getInt(source) & 0xffffffffL); } catch (Exception e) { continue; }
                MemoryBlock block = getMemoryBlock(target);
                if (block != null && block.isExecute() && !block.isWrite() && createAt(target, false)) made++;
            }
            println("Pass " + pass + ": created " + made + " functions from relocations");
            if (made == 0) break;
        }
    }

    private boolean createAt(Address entry, boolean listed) {
        if (getFunctionAt(entry) != null) return false;
        if (getFunctionContaining(entry) != null) {
            if (listed) problems.add("inside another function: " + entry);
            return false;
        }
        Data data = getDataAt(entry);
        if (data != null && data.isDefined()) return false;
        if (getInstructionAt(entry) == null) {
            if (getInstructionContaining(entry) != null) return false;
            // A relocation can also point at a constant or jump table inside the code section.
            if (!listed && !looksLikeCode(entry)) return false;
            new DisassembleCommand(entry, null, true).applyTo(currentProgram, monitor);
        }
        if (getInstructionAt(entry) == null) return false;
        return createFunction(entry, null) != null;
    }

    private boolean looksLikeCode(Address at) {
        try {
            if (currentProgram.getRelocationTable().hasRelocation(at)) return false;
            int previous = getByte(at.subtract(1)) & 0xff;
            return previous == 0x90 || previous == 0xcc || previous == 0xc3 || previous == 0;
        } catch (Exception e) { return false; }
    }

    // ---- names and types ----

    private void applyTypes(JsonObject layouts) throws Exception {
        CategoryPath category = new CategoryPath("/game");
        DataTypeManager manager = currentProgram.getDataTypeManager();
        for (var entry : layouts.entrySet()) {
            JsonObject layout = entry.getValue().getAsJsonObject();
            structs.put(entry.getKey(), layout);
            Structure empty = new StructureDataType(category, entry.getKey(), number(layout.get("size")), manager);
            types.put(entry.getKey(), (Structure) manager.addDataType(empty, DataTypeConflictHandler.REPLACE_HANDLER));
        }
        Set<String> done = new HashSet<>();
        for (String name : structs.keySet()) fill(name, done);
    }

    private void fill(String name, Set<String> done) {
        if (!done.add(name)) return;
        Structure type = types.get(name);
        for (JsonElement item : structs.get(name).getAsJsonArray("fields")) {
            JsonArray field = item.getAsJsonArray(); // [offset, type, name, optional note]
            String declared = field.get(1).getAsString();
            String base = declared.replaceAll("[ *\\[].*", "");
            if (structs.containsKey(base) && !declared.contains("*")) fill(base, done);
            DataType fieldType = parse(declared);
            if (fieldType == null) { problems.add("unknown type " + declared + " in " + name); continue; }
            String note = field.size() > 3 ? field.get(3).getAsString() : null;
            String label = field.get(2).isJsonNull() ? null : field.get(2).getAsString();
            try { type.replaceAtOffset(number(field.get(0)), fieldType, fieldType.getLength(), label, note); }
            catch (Exception e) { problems.add("field " + name + "." + label + ": " + e.getMessage()); }
        }
    }

    private DataType parse(String text) {
        String base = text.replaceAll("[ *\\[].*", "");
        DataType type = types.get(base);
        if (type == null) type = switch (base) {
            case "u8" -> ByteDataType.dataType;
            case "i8" -> SignedByteDataType.dataType;
            case "u16" -> UnsignedShortDataType.dataType;
            case "i16" -> ShortDataType.dataType;
            case "u32" -> UnsignedIntegerDataType.dataType;
            case "i32" -> IntegerDataType.dataType;
            case "f32" -> FloatDataType.dataType;
            case "f64" -> DoubleDataType.dataType;
            case "char" -> CharDataType.dataType;
            case "wchar" -> WideChar16DataType.dataType;
            case "void" -> VoidDataType.dataType;
            default -> null;
        };
        if (type == null) return null;
        for (char c : text.toCharArray()) if (c == '*') type = new PointerDataType(type, 4);
        List<Integer> dimensions = new ArrayList<>();
        var matcher = java.util.regex.Pattern.compile("\\[(\\d+)]").matcher(text);
        while (matcher.find()) dimensions.add(0, Integer.parseInt(matcher.group(1)));
        for (int count : dimensions) type = new ArrayDataType(type, count, type.getLength());
        return type;
    }

    private void applyGlobals(JsonObject globals) {
        for (var entry : globals.entrySet()) {
            JsonObject global = entry.getValue().getAsJsonObject();
            Address at = toAddr(entry.getKey());
            try {
                if (global.has("name")) createLabel(at, global.get("name").getAsString(), true, SourceType.USER_DEFINED);
                if (global.has("type")) {
                    DataType type = parse(global.get("type").getAsString());
                    if (type == null) throw new IllegalArgumentException("unknown type " + global.get("type"));
                    clearListing(at, at.add(type.getLength() - 1));
                    createData(at, type);
                }
            } catch (Exception e) { problems.add("global " + entry.getKey() + ": " + e.getMessage()); }
        }
    }

    private void applyFunctions(JsonObject functions) {
        for (var entry : functions.entrySet()) {
            JsonObject item = entry.getValue().getAsJsonObject();
            Function function = getFunctionAt(toAddr(entry.getKey()));
            if (function == null) { problems.add("no function at " + entry.getKey()); continue; }
            try {
                if (item.has("name") && !item.get("confidence").getAsString().equals("library")) function.setName(item.get("name").getAsString(), SourceType.USER_DEFINED);
                if (item.has("params")) applyParameters(function, item);
                if (item.has("purpose")) function.setComment(item.get("purpose").getAsString());
            } catch (Exception e) { problems.add("function " + entry.getKey() + ": " + e.getMessage()); }
        }
    }

    private void applyParameters(Function function, JsonObject item) throws Exception {
        List<ParameterImpl> parameters = new ArrayList<>();
        for (JsonElement element : item.getAsJsonArray("params")) {
            String text = element.getAsString(); // "type name"
            int split = text.lastIndexOf(' ');
            DataType type = parse(text.substring(0, split));
            if (type == null) throw new IllegalArgumentException("unknown type " + text);
            parameters.add(new ParameterImpl(text.substring(split + 1), type, currentProgram));
        }
        // The decompiler needs a calling convention: the callee removes its arguments only in __stdcall.
        int purge = function.getStackPurgeSize();
        function.setCallingConvention(purge != 0 && purge != Function.UNKNOWN_STACK_DEPTH_CHANGE ? "__stdcall" : "__cdecl");
        function.replaceParameters(parameters, Function.FunctionUpdateType.DYNAMIC_STORAGE_ALL_PARAMS, true, SourceType.USER_DEFINED);
        if (item.has("returns")) {
            DataType type = parse(item.get("returns").getAsString());
            if (type != null) function.setReturnType(type, SourceType.USER_DEFINED);
        }
    }

    private static int number(JsonElement value) {
        String text = value.getAsString();
        return text.startsWith("0x") ? Integer.parseInt(text.substring(2), 16) : Integer.parseInt(text);
    }

    // ---- call graph ----

    private void exportGraph(Path path) throws Exception {
        JsonObject graph = new JsonObject();
        for (Function function : currentProgram.getFunctionManager().getFunctions(true)) {
            if (function.isExternal() || !function.getEntryPoint().getAddressSpace().isMemorySpace()) continue;
            JsonObject row = new JsonObject();
            row.addProperty("name", function.getName());
            row.addProperty("auto", function.getSymbol().getSource() != SourceType.USER_DEFINED);
            row.addProperty("size", function.getBody().getNumAddresses());
            row.addProperty("end", function.getBody().getMaxAddress().toString());
            row.addProperty("thunk", function.isThunk());
            Set<String> calls = new TreeSet<>(), jumps = new TreeSet<>(), taken = new TreeSet<>();
            Set<String> imports = new TreeSet<>(), reads = new TreeSet<>(), writes = new TreeSet<>(), addresses = new TreeSet<>();
            JsonArray indirect = new JsonArray();
            int count = 0;
            for (Instruction instruction : currentProgram.getListing().getInstructions(function.getBody(), true)) {
                count++;
                FlowType flow = instruction.getFlowType();
                boolean resolved = false;
                for (Reference reference : instruction.getReferencesFrom()) {
                    Address to = reference.getToAddress();
                    if (to.isExternalAddress()) { imports.add(external(to)); resolved = true; continue; }
                    if (!to.isMemoryAddress()) continue;
                    MemoryBlock block = getMemoryBlock(to);
                    if (block == null) continue;
                    if (block.getName().equals(".idata")) {
                        for (Reference pointer : getReferencesFrom(to))
                            if (pointer.getToAddress().isExternalAddress()) { imports.add(external(pointer.getToAddress())); resolved = true; }
                        continue;
                    }
                    RefType type = reference.getReferenceType();
                    Function target = getFunctionAt(to);
                    if (type.isCall() && target != null) { calls.add(to.toString()); resolved = true; }
                    else if (type.isJump()) { if (target != null && target != function) jumps.add(to.toString()); resolved = true; }
                    else if (type.isFlow()) continue;
                    else if (target != null) taken.add(to.toString());
                    else if (type.isWrite()) writes.add(to.toString());
                    else if (type.isRead()) reads.add(to.toString());
                    else addresses.add(to.toString());
                }
                if (!resolved && flow.isComputed() && (flow.isCall() || flow.isJump())) indirect.add(instruction.getAddress() + " " + instruction);
            }
            row.addProperty("instructions", count);
            add(row, "calls", calls); add(row, "jumps", jumps); add(row, "taken", taken); add(row, "imports", imports);
            add(row, "reads", reads); add(row, "writes", writes); add(row, "addresses", addresses);
            if (indirect.size() > 0) row.add("indirect", indirect);
            graph.add(function.getEntryPoint().toString(), row);
        }
        Files.writeString(path, new GsonBuilder().setPrettyPrinting().create().toJson(graph));
        println("Call graph: " + graph.size() + " functions");
    }

    private String external(Address address) {
        Symbol symbol = currentProgram.getSymbolTable().getPrimarySymbol(address);
        return symbol.getParentNamespace().getName() + "!" + symbol.getName();
    }

    private static void add(JsonObject row, String key, Set<String> values) {
        if (values.isEmpty()) return;
        JsonArray array = new JsonArray();
        values.forEach(array::add);
        row.add(key, array);
    }

    // ---- C output ----

    private void decompile(JsonObject names, Path out, int threads) throws Exception {
        Path folder = out.resolve("c");
        ConcurrentLinkedQueue<DecompInterface> idle = new ConcurrentLinkedQueue<>();
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        JsonObject status = new JsonObject();
        List<Future<?>> jobs = new ArrayList<>();
        for (Function function : currentProgram.getFunctionManager().getFunctions(true)) {
            String entry = function.getEntryPoint().toString();
            JsonObject item = names.has(entry) ? names.getAsJsonObject(entry) : new JsonObject();
            String group = item.has("group") ? item.get("group").getAsString() : "unsorted";
            jobs.add(pool.submit(() -> {
                DecompInterface decompiler = idle.poll();
                try {
                    if (decompiler == null) { decompiler = new DecompInterface(); decompiler.openProgram(currentProgram); }
                    DecompileResults result = decompiler.decompileFunction(function, 120, monitor);
                    String text = result.decompileCompleted() ? result.getDecompiledFunction().getC() : null;
                    JsonObject row = new JsonObject();
                    if (text == null) row.addProperty("error", String.valueOf(result.getErrorMessage()).strip());
                    else {
                        text = text.replaceAll("(?m)[ \\t]+$", "").strip() + "\n";
                        String file = entry + "_" + function.getName().replaceAll("[^A-Za-z0-9_]", "_") + ".c";
                        Files.createDirectories(folder.resolve(group));
                        Files.writeString(folder.resolve(group).resolve(file), "// " + entry + "\n" + text);
                        row.addProperty("lines", text.lines().count());
                        if (text.contains("halt_baddata") || text.contains("Bad instruction")) row.addProperty("bad", true);
                    }
                    synchronized (status) { status.add(entry, row); }
                } catch (Exception e) { problems.add("decompile " + entry + ": " + e); }
                finally { if (decompiler != null) idle.add(decompiler); }
            }));
        }
        for (Future<?> job : jobs) job.get();
        pool.shutdown();
        idle.forEach(DecompInterface::dispose);
        Files.writeString(out.resolve("status.json"), new GsonBuilder().setPrettyPrinting().create().toJson(status));
        println("Decompiled " + status.size() + " functions");
    }
}
