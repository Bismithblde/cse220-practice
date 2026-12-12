import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.SortedSet;
import java.util.TreeSet;
import java.util.concurrent.atomic.AtomicBoolean;

import mars.Globals;
import mars.MIPSprogram;
import mars.ProcessingException;
import mars.ProgramStatement;
import mars.mips.hardware.AddressErrorException;
import mars.mips.hardware.Memory;
import mars.mips.hardware.MemoryAccessNotice;
import mars.mips.hardware.RegisterFile;
import mars.simulator.Simulator;
import mars.simulator.SimulatorNotice;
import mars.util.SystemIO;

@SuppressWarnings("deprecation") // MARS memory and simulator use java.util.Observable.
public final class Trace {
    private static final int MAX_STEPS = 512;
    private static final int WORDS_PER_SEGMENT = 64;
    private static final int MAX_OUTPUT_BYTES = 32 * 1024;
    private static final int MAX_ERROR_CHARS = 4096;
    private static final int HI = 33;
    private static final int LO = 34;

    private final PrintStream protocol;
    private final ByteArrayOutputStream output = new ByteArrayOutputStream();
    private final LinkedHashSet<Integer> dataWords = new LinkedHashSet<>();
    private final LinkedHashSet<Integer> stackWords = new LinkedHashSet<>();
    private boolean truncated;

    private Trace(PrintStream protocol) {
        this.protocol = protocol;
    }

    public static void main(String[] args) {
        new Trace(System.out).run(args[0]);
    }

    private void run(String filename) {
        // Redirect before MARS initializes its syscall streams. The protocol retains
        // the original stdout, including when a MIPS program writes directly to fd 1.
        BoundedOutput stdout = new BoundedOutput(output);
        System.setOut(new PrintStream(stdout, false, StandardCharsets.UTF_8));
        System.setErr(new PrintStream(new BoundedOutput(System.err), true, StandardCharsets.UTF_8));
        protocol.println("MARS_TRACE_V1");
        String error = null;
        try {
            simulate(filename);
            if (Globals.exitCode != 0) {
                error = "Program exited with status " + Globals.exitCode;
            }
        } catch (ProcessingException e) {
            error = e.errors().generateErrorAndWarningReport().strip();
        } catch (AddressErrorException e) {
            error = e.getMessage();
        } catch (IllegalStateException e) {
            error = e.getMessage();
        } finally {
            SystemIO.resetFiles();
        }

        String error64 = error == null ? "" : ",\"error64\":\"" + encode(
            error.substring(0, Math.min(error.length(), MAX_ERROR_CHARS))
                .getBytes(StandardCharsets.UTF_8)
        ) + "\"";
        protocol.println("{\"output64\":\"" + encode(output.toByteArray()) +
            "\",\"truncated\":" + (truncated || stdout.truncated) + error64 + "}");
    }

    private void simulate(String filename) throws ProcessingException, AddressErrorException {
        Globals.initialize(false);
        Globals.getSettings().setDelayedBranchingEnabledNonPersistent(false);
        Memory memory = Globals.memory;
        // Observe both assembly writes and runtime accesses (including heap and stack).
        memory.addObserver((source, event) -> recordAccess((MemoryAccessNotice) event),
            Memory.dataSegmentBaseAddress, Memory.dataSegmentLimitAddress - 4);
        memory.addObserver((source, event) -> recordAccess((MemoryAccessNotice) event),
            Memory.stackLimitAddress + 4, Memory.stackBaseAddress);

        MIPSprogram program = new MIPSprogram();
        program.readSource(filename);
        program.tokenize();
        program.assemble(new ArrayList<>(List.of(program)), true);
        RegisterFile.initializeProgramCounter(true);

        // Unchecked syscall failures (such as a numeric read at EOF) can end the
        // MARS worker without a ProcessingException or a normal simulator stop.
        AtomicBoolean stopped = new AtomicBoolean();
        Simulator.getInstance().addObserver((source, event) ->
            stopped.set(((SimulatorNotice) event).getAction() == SimulatorNotice.SIMULATOR_STOP));

        for (int steps = 0; ; steps++) {
            int pc = RegisterFile.getProgramCounter();
            ProgramStatement instruction = memory.getStatementNoNotify(pc);
            if (instruction == null) return;
            if (steps == MAX_STEPS) {
                truncated = true;
                return;
            }

            int line = program.getSourceLineList().get(instruction.getSourceLine() - 1)
                .getLineNumber();
            try {
                stopped.set(false);
                if (program.simulateStepAtPC(null)) return;
                if (!stopped.get()) {
                    throw new IllegalStateException("MARS could not complete the instruction on line " + line);
                }
            } finally {
                // Pair the executed instruction's PC and source line with its resulting state.
                emitFrame(line, pc);
            }
        }
    }

    private void recordAccess(MemoryAccessNotice access) {
        int address = access.getAddress();
        int lastWord = (address + access.getLength() - 1) & ~3;
        LinkedHashSet<Integer> words = Memory.inDataSegment(address) ? dataWords : stackWords;
        for (int word = address & ~3; word <= lastWord; word += 4) {
            words.remove(word);
            words.add(word);
            if (words.size() > WORDS_PER_SEGMENT) {
                words.remove(words.iterator().next());
                truncated = true;
            }
        }
    }

    private void emitFrame(int line, int pc) throws AddressErrorException {
        StringBuilder frame = new StringBuilder();
        frame.append("{\"line\":").append(line).append(",\"pc\":").append(Integer.toUnsignedLong(pc))
            .append(",\"regs\":[");
        for (int reg = 0; reg < 32; reg++) {
            if (reg != 0) frame.append(',');
            frame.append(RegisterFile.getValue(reg));
        }
        frame.append("],\"hi\":").append(RegisterFile.getValue(HI))
            .append(",\"lo\":").append(RegisterFile.getValue(LO)).append(",\"memory\":[");

        SortedSet<Integer> addresses = new TreeSet<>(dataWords);
        addresses.addAll(stackWords);
        boolean first = true;
        for (int address : addresses) {
            if (!first) frame.append(',');
            first = false;
            frame.append('[').append(address).append(',')
                .append(Globals.memory.getWordNoNotify(address)).append(']');
        }
        protocol.println(frame.append("]}"));
    }

    private static String encode(byte[] bytes) {
        return Base64.getEncoder().encodeToString(bytes);
    }

    private static final class BoundedOutput extends OutputStream {
        private final OutputStream target;
        private int remaining = MAX_OUTPUT_BYTES;
        private boolean truncated;

        private BoundedOutput(OutputStream target) {
            this.target = target;
        }

        @Override
        public void write(int value) throws IOException {
            if (remaining > 0) {
                target.write(value);
                remaining--;
            } else {
                truncated = true;
            }
        }

        @Override
        public void write(byte[] buffer, int offset, int length) throws IOException {
            int count = Math.min(length, remaining);
            target.write(buffer, offset, count);
            remaining -= count;
            if (length > count) truncated = true;
        }

        @Override
        public void flush() throws IOException {
            target.flush();
        }
    }
}
