package id.kelompok2.hho.experiment;

import id.kelompok2.hho.benchmark.Baselines;
import id.kelompok2.hho.core.HarrisHawksOptimization;
import id.kelompok2.hho.core.OptimizationResult;
import id.kelompok2.hho.core.Optimizer;
import id.kelompok2.hho.scheduling.Heuristics;
import id.kelompok2.hho.scheduling.SchedulingProblem;
import id.kelompok2.hho.sim.CloudSimScenario;

import java.awt.Desktop;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Program demo: jalankan simulasi CloudSim, lalu tampilkan grafiknya.
 *
 * Alur untuk setiap jumlah task:
 *   1. Buat skenario (panjang task dan kecepatan VM)
 *   2. Algoritma mencari jadwal task ke VM
 *   3. Jadwal dieksekusi di CloudSim
 *   4. Metrik diambil dari hasil simulasi
 * Setelah selesai, hasil ditulis ke results/grafik.html dan dibuka di browser.
 *
 * Argumen: [run=10] [iterasi=500] [jumlah task dipisah koma=100,200,500,1000]
 */
public final class GrafikSimulasi {

    private static final int N = 30;
    private static final int M = CloudSimScenario.VM_COUNT;
    private static final String[] META = {"HHO", "PSO", "GA", "DE"};
    private static final int TITIK_KURVA = 100;

    /** Rangkuman satu algoritma pada satu jumlah task. */
    private static final class Baris {
        double[] makespan, util, imb, resp;
        double[] kurva;                        // rata-rata antar-run
        CloudSimScenario.SimOutcome terbaik;   // run terbaik, untuk Gantt
        boolean meta;
    }

    public static void main(String[] args) throws IOException {
        final int runs = args.length > 0 ? Integer.parseInt(args[0]) : 10;
        final int iter = args.length > 1 ? Integer.parseInt(args[1]) : 500;
        final String[] ukuran = (args.length > 2 ? args[2] : "100,200,500,1000").split(",");
        final long mulai = System.nanoTime();

        System.out.printf("SIMULASI CLOUDSIM + HHO | %d datacenter, %d VM, N=%d, T=%d, run=%d%n%n",
                CloudSimScenario.DATACENTERS, M, N, iter, runs);

        StringBuilder js = new StringBuilder();
        js.append(String.format(Locale.US,
            "{\"waktu\":\"%s\",\"runs\":%d,\"iter\":%d,\"n\":%d,\"vm\":%d,\"dc\":%d,\"kasus\":{",
            LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm")),
            runs, iter, N, M, CloudSimScenario.DATACENTERS));

        for (int u = 0; u < ukuran.length; u++) {
            int nTask = Integer.parseInt(ukuran[u].trim());
            if (u > 0) js.append(',');
            js.append('"').append(nTask).append("\":").append(jalankan(nTask, runs, iter));
        }
        js.append("}}");

        Path out = Paths.get("results");
        Files.createDirectories(out);
        String html;
        try (InputStream in = GrafikSimulasi.class.getResourceAsStream("/grafik.html")) {
            html = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
        Path file = out.resolve("grafik.html");
        Files.writeString(file, html.replace("/*DATA*/null", js.toString()), StandardCharsets.UTF_8);

        System.out.printf("Selesai dalam %.1f detik.%nGrafik: %s%n",
                (System.nanoTime() - mulai) / 1e9, file.toAbsolutePath());
        bukaBrowser(file);
        System.exit(0);
    }

    /** Jalankan semua algoritma untuk satu jumlah task. Hasil berupa JSON. */
    private static String jalankan(int nTask, int runs, int iter) {
        // LANGKAH 1: skenario
        SchedulingProblem p = CloudSimScenario.problem(nTask, M, nTask);
        System.out.printf("[%d task] batas bawah makespan %.1f s%n", nTask, p.lowerBoundMakespan());

        Map<String, Baris> hasil = new LinkedHashMap<>();
        Map<String, int[]> heuristik = new LinkedHashMap<>();
        heuristik.put("Max-Min", Heuristics.maxMin(p));
        heuristik.put("FCFS", Heuristics.fcfs(p));
        heuristik.put("SJF", Heuristics.sjf(p));
        heuristik.put("Min-Min", Heuristics.minMin(p));
        heuristik.put("Round-Robin", Heuristics.roundRobin(p));

        for (var e : heuristik.entrySet()) {
            Baris b = new Baris();
            siapkan(b, 1);
            catat(b, 0, simulasi(p, e.getValue()));
            hasil.put(e.getKey(), b);
            cetak(e.getKey(), b);
        }

        String fase = "[]";
        for (String alg : META) {
            Baris b = new Baris();
            siapkan(b, runs);
            b.meta = true;
            b.kurva = new double[TITIK_KURVA + 1];
            for (int r = 0; r < runs; r++) {
                // LANGKAH 2: algoritma mencari jadwal (seed sama untuk semua)
                OptimizationResult res = buat(alg, iter, 7_000L * nTask + r, r == 0).optimize(p);
                int[] jadwal = p.decode(res.bestPosition);
                // LANGKAH 3 dan 4: eksekusi di CloudSim, ambil metriknya
                catat(b, r, simulasi(p, jadwal));
                for (int k = 0; k <= TITIK_KURVA; k++)
                    b.kurva[k] += res.convergenceCurve[posisi(k, iter)] / runs;
                if (r == 0 && res instanceof HarrisHawksOptimization.Result h) fase = faseJson(h, iter);
            }
            hasil.put(alg, b);
            cetak(alg, b);
        }
        System.out.println();

        StringBuilder s = new StringBuilder();
        s.append("{\"lb\":").append(f(p.lowerBoundMakespan(), 2))
         .append(",\"mips\":").append(arr(p.vmMipsArray(), 0))
         .append(",\"len\":").append(arr(p.taskLengths(), 0))
         .append(",\"fase\":").append(fase).append(",\"alg\":{");
        boolean first = true;
        for (var e : hasil.entrySet()) {
            Baris b = e.getValue();
            if (!first) s.append(',');
            first = false;
            s.append('"').append(e.getKey()).append("\":{\"meta\":").append(b.meta)
             .append(",\"avg\":").append(f(Statistics.mean(b.makespan), 2))
             .append(",\"std\":").append(f(b.makespan.length > 1 ? Statistics.std(b.makespan) : 0, 2))
             .append(",\"util\":").append(f(Statistics.mean(b.util), 4))
             .append(",\"imb\":").append(f(Statistics.mean(b.imb), 4))
             .append(",\"resp\":").append(f(Statistics.mean(b.resp), 1));
            if (b.kurva != null) s.append(",\"kurva\":").append(arr(b.kurva, 1));
            var o = b.terbaik;
            s.append(",\"mk\":").append(f(o.makespan, 1)).append(",\"gantt\":[");
            for (int i = 0; i < o.cloudletVm.length; i++) {
                if (i > 0) s.append(',');
                s.append('[').append(o.cloudletVm[i]).append(',').append(f(o.cloudletStart[i], 0))
                 .append(',').append(f(o.cloudletFinish[i], 0)).append(',').append(o.cloudletId[i]).append(']');
            }
            s.append("]}");
        }
        return s.append("}}").toString();
    }

    private static CloudSimScenario.SimOutcome simulasi(SchedulingProblem p, int[] jadwal) {
        return CloudSimScenario.run(p.taskLengths(), p.vmMipsArray(), jadwal);
    }

    private static Optimizer buat(String alg, int iter, long seed, boolean trace) {
        return switch (alg) {
            case "HHO" -> {
                var c = new HarrisHawksOptimization.Config(N, iter, seed);
                c.trace = trace;                       // hanya mencatat, tidak mengubah hasil
                yield new HarrisHawksOptimization(c);
            }
            case "PSO" -> new Baselines.Pso(N, iter, seed);
            case "GA"  -> new Baselines.Ga(N, iter, seed);
            default    -> new Baselines.De(N, iter, seed);
        };
    }

    private static void siapkan(Baris b, int runs) {
        b.makespan = new double[runs]; b.util = new double[runs];
        b.imb = new double[runs];      b.resp = new double[runs];
    }

    private static void catat(Baris b, int r, CloudSimScenario.SimOutcome o) {
        b.makespan[r] = o.makespan; b.util[r] = o.avgVmUtilization;
        b.imb[r] = o.degreeOfImbalance; b.resp[r] = o.avgResponseTime;
        if (b.terbaik == null || o.makespan < b.terbaik.makespan) b.terbaik = o;
    }

    private static void cetak(String nama, Baris b) {
        System.out.printf(Locale.US, "   %-12s makespan %10.1f s   utilisasi %5.1f%%%n",
                nama, Statistics.mean(b.makespan), 100 * Statistics.mean(b.util));
    }

    /** Jumlah hawk per fase, dikelompokkan menjadi 50 irisan iterasi. */
    private static String faseJson(HarrisHawksOptimization.Result h, int iter) {
        final int irisan = Math.min(50, iter);
        StringBuilder s = new StringBuilder("[");
        for (int k = 0; k < irisan; k++) {
            int a = k * iter / irisan, z = (k + 1) * iter / irisan;
            double[] c = new double[HarrisHawksOptimization.Phase.values().length];
            for (int t = a; t < z; t++)
                for (var ph : h.phaseTrace[t]) c[ph.ordinal()] += 1.0 / ((z - a) * N);
            if (k > 0) s.append(',');
            s.append(arr(c, 4));
        }
        return s.append(']').toString();
    }

    private static int posisi(int k, int iter) {
        return Math.min(iter - 1, (int) Math.round((double) k * (iter - 1) / TITIK_KURVA));
    }

    private static String f(double v, int d) { return String.format(Locale.US, "%." + d + "f", v); }

    private static String arr(double[] v, int d) {
        StringBuilder s = new StringBuilder("[");
        for (int i = 0; i < v.length; i++) { if (i > 0) s.append(','); s.append(f(v[i], d)); }
        return s.append(']').toString();
    }

    private static void bukaBrowser(Path file) {
        if (Boolean.getBoolean("tanpaBrowser")) return;
        try { Desktop.getDesktop().browse(file.toAbsolutePath().toUri()); }
        catch (Exception e) { System.out.println("Buka file grafik di atas secara manual di browser."); }
    }

    private GrafikSimulasi() {}
}
