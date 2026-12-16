package com.ems.repository;

import com.ems.entity.Salary;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SalaryRepository extends JpaRepository<Salary, Long> {
    List<Salary> findByEmployeeIdOrderByPaymentDateDesc(Long employeeId);
    List<Salary> findAllByOrderByPaymentDateDescIdDesc();
}
